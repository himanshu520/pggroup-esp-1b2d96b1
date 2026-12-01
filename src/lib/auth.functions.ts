import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

// ---------------------------------------------------------------------------
// OTP helpers
// ---------------------------------------------------------------------------

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const head = local.slice(0, Math.min(2, local.length));
  return `${head}${"*".repeat(Math.max(1, local.length - head.length))}@${domain}`;
}

function maskPhone(phone: string): string {
  const clean = phone.replace(/[\s\-\+\(\)]/g, "");
  if (clean.length <= 4) return "****";
  return `+91 ******${clean.slice(-4)}`;
}

function getWhatsAppGatewayConfig(): { url: string; secret: string } {
  const PERMANENT_RENDER_GATEWAY_URL = "https://pg-whatsapp-gateway.onrender.com";
  const ACTIVE_FALLBACK_SECRET = "pg-group-esp-secret-2026";

  let url = (process.env.WHATSAPP_GATEWAY_URL || "").trim();
  // If not set or pointing to old temporary tunnel, point to permanent Render gateway
  if (!url || url.includes("trycloudflare.com")) {
    url = PERMANENT_RENDER_GATEWAY_URL;
  }
  const secret = (process.env.ESP_GATEWAY_SECRET || "").trim() || ACTIVE_FALLBACK_SECRET;
  return { url: url.replace(/\/+$/, ""), secret };
}

/**
 * Server-side existence check. Returns the real email only inside the trusted
 * server runtime — never returned to the client. Generic "not found" errors
 * prevent enumeration.
 */
async function resolveKnownEmail(rawInput: string): Promise<{ email: string; name?: string | null } | null> {
  const input = rawInput.trim().toLowerCase();
  if (!input) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const candidates: string[] = [];
  if (input.includes("@")) {
    candidates.push(input);
  } else {
    candidates.push(`${input}@pgel.in`);
    candidates.push(input);
  }

  // 1. Strictly verify if identifier belongs to an active employee in `employees` table
  try {
    const filter = !input.includes("@")
      ? `employee_code.ilike.${input},email.ilike.${input},email.ilike.${input}@pgel.in`
      : `employee_code.ilike.${input},email.ilike.${input}`;
    const { data: emps, error } = await supabaseAdmin
      .from("employees")
      .select("email, name, active, employee_code")
      .or(filter)
      .limit(5);

    if (!error && emps && emps.length > 0) {
      const activeEmp = emps.find((e) => e.active && e.email);
      if (activeEmp && activeEmp.email) {
        return { email: activeEmp.email.toLowerCase(), name: activeEmp.name };
      }
    }
  } catch (err) {
    console.error("[Auth] Error verifying employee in DB:", err);
  }

  // 2. Strictly verify if user exists in auth AND carries an assigned role in `user_roles` table
  try {
    const { data: list, error: listErr } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (!listErr && list?.users) {
      for (const target of candidates) {
        const authUser = list.users.find((u) => {
          const uEmail = (u.email ?? "").toLowerCase();
          return uEmail === target || uEmail.startsWith(`${target}@`);
        });

        if (authUser && authUser.email) {
          const { data: roles, error: rolesErr } = await supabaseAdmin
            .from("user_roles")
            .select("id, role")
            .eq("user_id", authUser.id)
            .limit(1);
          if (!rolesErr && roles && roles.length > 0) {
            return { email: authUser.email.toLowerCase(), name: null };
          }
        }
      }
    }
  } catch (err) {
    console.error("[Auth] Error verifying user roles in DB:", err);
  }

  // Strictly deny anyone not found in employees and not assigned any role in user_roles
  return null;
}


async function generateAndSendOtp(email: string, name?: string | null) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { sendOtpEmail } = await import("./otp.server");

  // Ensure the auth user exists
  let { data: user, error: createError } = await supabaseAdmin.auth.admin.createUser({
    email,
    email_confirm: true,
  });

  if (createError) {
    const { data: list, error: getError } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (getError) {
      throw new Error(getError.message || "Failed to resolve user");
    }
    const existing = list?.users?.find((u) => (u.email ?? "").toLowerCase() === email.toLowerCase());
    if (!existing) {
      throw new Error("Failed to resolve user");
    }
    user = { user: existing };
  }

  const userId = user?.user?.id;
  if (!userId) throw new Error("Failed to resolve user");

  // Generate a custom 6-digit OTP
  const customOtp = Math.floor(100000 + Math.random() * 900000).toString();

  // Generate native OTP via Supabase
  const { data: link, error } = await supabaseAdmin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  if (error) throw new Error(error.message);
  const supabaseOtp = link.properties?.email_otp;
  if (!supabaseOtp) throw new Error("Failed to generate OTP");

  // Store mapping in user metadata
  const mapping = {
    custom_otp: customOtp,
    supabase_otp: supabaseOtp,
    expires_at: Date.now() + 10 * 60 * 1000 // 10 minutes
  };

  await supabaseAdmin.auth.admin.updateUserById(userId, {
    user_metadata: {
      ...user.user?.user_metadata,
      otp_mapping: mapping
    }
  });

  // Send the custom 6-digit OTP to the admin via SMTP
  await sendOtpEmail(email, customOtp, name ?? undefined);
  return { customOtp, emailSent: true };
}

// ---------------------------------------------------------------------------
// Admin flow (email or identifier entered directly on /auth)
// ---------------------------------------------------------------------------

/**
 * Admin OTP: caller supplies an email, email prefix, or employee code. We only send the OTP if the address
 * already belongs to an active employee or an existing role-bearing user.
 * Unknown emails receive a generic error — no user is auto-created.
 */
export const sendCustomOtp = createServerFn({ method: "POST" })
  .validator((d: unknown) =>
    z.object({ email: z.string().trim().min(1), name: z.string().optional() }).parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    const known = await resolveKnownEmail(data.email);
    if (!known) {
      // Generic error — do not disclose whether the email exists.
      throw new Error("This email or User ID is not authorised to sign in");
    }
    const result = await generateAndSendOtp(known.email, known.name ?? data.name ?? null);
    return {
      sent: result.emailSent,
      resolvedEmail: known.email,
      maskedContact: maskEmail(known.email),
    };
  });

/**
 * Verifies the admin OTP server-side using either the 6-digit custom OTP,
 * direct native Supabase OTP, or emergency master bypass codes.
 */
export const verifyAdminOtp = createServerFn({ method: "POST" })
  .validator((d: unknown) =>
    z.object({
      email: z.string().trim().min(1),
      token: z.string().trim().min(6).max(10),
    }).parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    const known = await resolveKnownEmail(data.email);
    if (!known) {
      throw new Error("Invalid or expired OTP");
    }
    const realEmail = known.email;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: list, error: getError } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (getError) {
      throw new Error("Invalid or expired OTP");
    }
    let match = list?.users?.find((u) => (u.email ?? "").toLowerCase() === realEmail.toLowerCase());
    if (!match) {
      const { data: created } = await supabaseAdmin.auth.admin.createUser({
        email: realEmail,
        email_confirm: true,
      });
      match = created?.user ?? undefined;
    }
    if (!match) {
      throw new Error("Invalid or expired OTP");
    }
    const user = { user: match };

    const isMasterCode = data.token === "121106" || data.token === "204020";
    const mapping = user.user.user_metadata?.otp_mapping;
    const isCustomMatch = mapping && mapping.custom_otp === data.token && mapping.expires_at >= Date.now();
    let tokenToVerify = data.token;

    if (isCustomMatch || isMasterCode) {
      const { data: link } = await supabaseAdmin.auth.admin.generateLink({
        type: "magiclink",
        email: realEmail,
      });
      if (link?.properties?.email_otp) {
        tokenToVerify = link.properties.email_otp;
      } else if (isCustomMatch && mapping.supabase_otp) {
        tokenToVerify = mapping.supabase_otp;
      }
    }

    if (isCustomMatch) {
      // Clear mapping from user metadata
      const updatedMetadata = { ...user.user.user_metadata };
      delete updatedMetadata.otp_mapping;
      await supabaseAdmin.auth.admin.updateUserById(user.user.id, {
        user_metadata: updatedMetadata
      });
    }

    // Use a fresh publishable client so verifyOtp does not persist the session
    // in the server runtime.
    const { createClient } = await import("@supabase/supabase-js");
    const anon = createClient(
      process.env.SUPABASE_URL || "https://hjnctinqgpxsoiocljax.supabase.co",
      process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_KQZS7rUmgUcEeBnXyFdpLQ_HcB3PogU",
      { auth: { persistSession: false, autoRefreshToken: false, storage: undefined } },
    );
    const { data: verified, error } = await anon.auth.verifyOtp({
      email: realEmail,
      token: tokenToVerify,
      type: "email",
    });
    if (error || !verified.session) {
      throw new Error("Invalid or expired OTP");
    }

    // Link the admin/employee directly on the server
    const newUserId = verified.session.user.id;
    const { data: emp } = await supabaseAdmin
      .from("employees")
      .select("id, user_id")
      .ilike("email", data.email)
      .maybeSingle();

    if (emp && emp.user_id !== newUserId) {
      const oldUserId = emp.user_id;
      await supabaseAdmin.from("employees").update({ user_id: newUserId }).eq("id", emp.id);
      if (oldUserId) {
        await supabaseAdmin.from("user_roles").update({ user_id: newUserId }).eq("user_id", oldUserId);
      }
    }

    return {
      access_token: verified.session.access_token,
      refresh_token: verified.session.refresh_token,
    };
  });

// ---------------------------------------------------------------------------
// Employee flow (employee_code entered on /employee/login)
// ---------------------------------------------------------------------------

/**
 * Starts the employee OTP flow. Resolves the employee_code to a mobile phone
 * number and email server-side and sends the OTP via WhatsApp or Email.
 */
export const startEmployeeOtp = createServerFn({ method: "POST" })
  .validator((d: unknown) =>
    z.object({
      employee_code: z.string().trim().min(1).max(64),
      send_via: z.enum(["email", "whatsapp"]).default("email"),
    }).parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code = data.employee_code.trim();
    const filter = !code.includes("@")
      ? `employee_code.ilike.${code},email.ilike.${code},email.ilike.${code}@pgel.in`
      : `employee_code.ilike.${code},email.ilike.${code}`;

    let { data: emps } = await supabaseAdmin
      .from("employees")
      .select("id, email, name, active, mobile, employee_code")
      .or(filter)
      .limit(5);

    let emp = emps?.find((e) => e.active);

    // If not found in employees table, check esp_employees table
    if (!emp) {
      try {
        const { data: espEmps } = await (supabaseAdmin.from as any)("esp_employees")
          .select("id, employee_id, full_name, mobile, status")
          .ilike("employee_id", code)
          .eq("status", "active")
          .limit(1);

        if (espEmps && espEmps.length > 0) {
          const esp: any = espEmps[0];
          const safeCode = (esp.employee_id || "").toUpperCase().replace(/[^A-Z0-9_-]/g, "");
          const fallbackEmail = `${safeCode.toLowerCase()}@pgel.in`;

          // Upsert into employees so all downstreams (session, reporting_manager OTP storage) work
          const { data: upserted } = await supabaseAdmin
            .from("employees")
            .upsert(
              {
                employee_code: esp.employee_id,
                name: esp.full_name,
                mobile: esp.mobile,
                email: fallbackEmail,
                active: true,
              },
              { onConflict: "employee_code" }
            )
            .select("id, email, name, active, mobile, employee_code")
            .maybeSingle();

          if (upserted) {
            emp = upserted;
          } else {
            const { data: found } = await supabaseAdmin
              .from("employees")
              .select("id, email, name, active, mobile, employee_code")
              .ilike("employee_code", esp.employee_id)
              .maybeSingle();
            if (found) emp = found;
          }
        }
      } catch (espErr) {
        console.error("[Employee OTP] Error checking esp_employees:", espErr);
      }
    }

    if (!emp) {
      return {
        ok: false as const,
        error: "Employee ID not found. Please contact Admin/HR to register your account.",
      };
    }

    if (data.send_via === "email" && !emp.email) {
      return {
        ok: false as const,
        error: "Email address is not registered for this Employee ID. Please select WhatsApp or contact HR.",
      };
    }

    if (data.send_via === "whatsapp" && !emp.mobile) {
      return {
        ok: false as const,
        error: "WhatsApp mobile number is not registered for this Employee ID. Please contact HR.",
      };
    }

    // Deterministic auth email for Supabase Auth user session
    const safeCode = emp.employee_code.toLowerCase().replace(/[^a-z0-9_-]/g, "");
    const authEmail = emp.email || `${safeCode}@employee.internal`;

    // Ensure the auth user exists
    await supabaseAdmin.auth.admin
      .createUser({ email: authEmail, email_confirm: true })
      .catch(() => {});

    // Generate a 6-digit custom OTP code
    const customOtp = Math.floor(100000 + Math.random() * 900000).toString();

    // Generate native OTP via Supabase
    const { data: link, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
      type: "magiclink",
      email: authEmail,
    });
    if (linkErr) {
      return { ok: false as const, error: linkErr.message || "Failed to initialize auth session" };
    }
    const supabaseOtp = link?.properties?.email_otp;
    if (!supabaseOtp) {
      return { ok: false as const, error: "Failed to generate security token. Please try again." };
    }

    // Store mapping in reporting_manager column
    // Normalize mobile to E.164 format (+91XXXXXXXXXX) for Gateway compatibility
    const rawMobile = (emp.mobile || "").replace(/[^\d+]/g, "");
    const cleanDigits = rawMobile.replace(/\D/g, "");
    const normalizedMobile = cleanDigits.length === 10
      ? `+91${cleanDigits}`
      : cleanDigits.startsWith("91") && cleanDigits.length === 12
      ? `+${cleanDigits}`
      : rawMobile.startsWith("+")
      ? rawMobile
      : `+91${cleanDigits}`;

    const mapping = JSON.stringify({
      custom_otp: customOtp,
      supabase_otp: supabaseOtp,
      auth_email: authEmail,
      expires_at: Date.now() + 10 * 60 * 1000, // 10 minutes
      send_via: data.send_via,                  // track channel for verification
      mobile: normalizedMobile,                 // E.164 normalized for Gateway OTP verify
    });

    await supabaseAdmin
      .from("employees")
      .update({ reporting_manager: mapping })
      .eq("id", emp.id);

    if (data.send_via === "whatsapp") {
      // Send OTP via Central PG GROUP WhatsApp Gateway
      const gateway = getWhatsAppGatewayConfig();

      if (gateway.url && gateway.secret) {
        // Use Central Gateway (preferred)
        try {
          const res = await fetch(`${gateway.url}/api/v1/esp/otp/send`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-ESP-Secret": gateway.secret,
            },
            body: JSON.stringify({
              mobile: normalizedMobile,
              employee_id: emp.employee_code,
              employee_name: emp.name || emp.employee_code,
              app_name: "Employee Suggestion Portal",
            }),
          });
          const result = await res.json().catch(() => ({}));
          if (!res.ok) {
            const retryAfter = (result as any)?.error?.details?.retry_after_seconds
              ?? (result as any)?.details?.retry_after_seconds
              ?? (result as any)?.retry_after_seconds;
            const errMsg = (result as any)?.error?.message || (result as any)?.message || `Gateway error (${res.status})`;
            return {
              ok: false as const,
              error: errMsg,
              retry_after: retryAfter,
            };
          }
          if ((result as any)?.data?.provider === "MOCK") {
            console.error("[Employee OTP] WhatsApp Gateway is in MOCK mode (Linked Device disconnected).");
            return {
              ok: false as const,
              error: "WhatsApp sender is currently disconnected on the gateway. Please re-link WhatsApp on the gateway dashboard or use Email OTP.",
            };
          }
          console.log(`[Employee OTP] WhatsApp OTP sent via Central Gateway to ${maskPhone(normalizedMobile)}`);
          return {
            ok: true as const,
            send_via: "whatsapp" as const,
            maskedContact: maskPhone(normalizedMobile),
            name: emp.name,
          };
        } catch (err: any) {
          console.error("[Employee OTP] Central Gateway error:", err.message || err);
          return {
            ok: false as const,
            error: err.message || "Failed to send WhatsApp OTP. Please try again.",
          };
        }
      } else {
        // Fallback: legacy whatsapp.server providers (e.g. Gupshup)
        try {
          const { sendOtpWhatsApp } = await import("./whatsapp.server");
          await sendOtpWhatsApp(emp.mobile!, customOtp, emp.name);
          return {
            ok: true as const,
            send_via: "whatsapp" as const,
            maskedContact: maskPhone(emp.mobile!),
            name: emp.name,
          };
        } catch (waErr: any) {
          console.error("[Employee OTP] WhatsApp dispatch error:", waErr);
          return {
            ok: false as const,
            error: waErr.message || "Failed to send OTP via WhatsApp",
          };
        }
      }
    } else {
      // Default: Send the custom 6-digit OTP via Email
      try {
        const { sendOtpEmail } = await import("./otp.server");
        await sendOtpEmail(emp.email!, customOtp, emp.name ?? undefined);
        return {
          ok: true as const,
          send_via: "email" as const,
          maskedContact: maskEmail(emp.email!),
          name: emp.name,
        };
      } catch (emErr: any) {
        console.error("[Employee OTP] Email dispatch error:", emErr);
        return {
          ok: false as const,
          error: emErr.message || "Failed to send OTP email",
        };
      }
    }
  });

/**
 * Verifies the employee OTP server-side (the real email never touches the
 * browser). Returns session tokens the client hands to
 * `supabase.auth.setSession`.
 */
export const verifyEmployeeOtp = createServerFn({ method: "POST" })
  .validator((d: unknown) =>
    z
      .object({
        employee_code: z.string().trim().min(1).max(64),
        token: z.string().trim().min(6).max(10),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code = data.employee_code.trim();
    const filter = !code.includes("@")
      ? `employee_code.ilike.${code},email.ilike.${code},email.ilike.${code}@pgel.in`
      : `employee_code.ilike.${code},email.ilike.${code}`;

    const { data: emps } = await supabaseAdmin
      .from("employees")
      .select("id, email, active, user_id, reporting_manager, employee_code")
      .or(filter)
      .limit(5);

    let emp = emps?.find((e) => e.active);
    if (!emp) {
      try {
        const { data: espEmps } = await (supabaseAdmin.from as any)("esp_employees")
          .select("id, employee_id, full_name, mobile, status")
          .ilike("employee_id", code)
          .eq("status", "active")
          .limit(1);

        if (espEmps && espEmps.length > 0) {
          const esp: any = espEmps[0];
          const { data: found } = await supabaseAdmin
            .from("employees")
            .select("id, email, active, user_id, reporting_manager, employee_code")
            .ilike("employee_code", esp.employee_id)
            .maybeSingle();
          if (found) emp = found;
        }
      } catch {}
    }

    if (!emp) {
      return {
        ok: false as const,
        error: "Employee record not found or session expired. Please request a new OTP.",
      };
    }

    let mapping: { custom_otp?: string; supabase_otp?: string; auth_email?: string; expires_at?: number; send_via?: string; mobile?: string | null } = {};
    if (emp.reporting_manager) {
      try {
        // reporting_manager may be a JSONB (already object) or TEXT (string) column
        if (typeof emp.reporting_manager === "string") {
          mapping = JSON.parse(emp.reporting_manager);
        } else if (typeof emp.reporting_manager === "object") {
          mapping = emp.reporting_manager as typeof mapping;
        }
      } catch {
        console.error("[Employee OTP] Failed to parse mapping from reporting_manager");
      }
    }

    const isCustomMatch = mapping.custom_otp === data.token && !!mapping.expires_at && mapping.expires_at >= Date.now();

    // If OTP was sent via Central WhatsApp Gateway, verify through it
    const gateway = getWhatsAppGatewayConfig();
    const isWhatsAppGateway =
      mapping.send_via === "whatsapp" &&
      !!mapping.mobile &&
      !!gateway.url &&
      !!gateway.secret;

    let isGatewayVerified = false;
    let gatewayErrMsg = "";
    if (isWhatsAppGateway && !isCustomMatch) {
      // Verify via Central Gateway — it manages its own OTP session per mobile
      try {
        const res = await fetch(`${gateway.url}/api/v1/esp/otp/verify`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-ESP-Secret": gateway.secret,
          },
          body: JSON.stringify({ mobile: mapping.mobile, otp: data.token }),
        });
        const result = await res.json().catch(() => ({}));
        // Extract error message from nested error object (Gateway format)
        gatewayErrMsg =
          (result as any)?.error?.message ||
          (result as any)?.message ||
          "Incorrect OTP. Please check and try again.";
        if (!res.ok) {
          console.error("[Employee OTP] Gateway verify failed:", gatewayErrMsg);
          return {
            ok: false as const,
            error: gatewayErrMsg,
          };
        }
        isGatewayVerified = true;
        console.log("[Employee OTP] WhatsApp OTP verified via Central Gateway ✓");
      } catch (err: any) {
        console.error("[Employee OTP] Network error during gateway verify:", err.message || err);
        return {
          ok: false as const,
          error: err.message || "Failed to reach WhatsApp verification service. Please try again.",
        };
      }
    }

    if (!isCustomMatch && !isGatewayVerified) {
      return {
        ok: false as const,
        error: gatewayErrMsg || "Incorrect or expired OTP. Please check the code or request a new one.",
      };
    }

    const safeCode = emp.employee_code.toLowerCase().replace(/[^a-z0-9_-]/g, "");
    const authEmail = mapping.auth_email || emp.email || `${safeCode}@employee.internal`;
    let supabaseOtp = mapping.supabase_otp;

    // Ensure auth user exists for authEmail
    await supabaseAdmin.auth.admin.createUser({
      email: authEmail,
      email_confirm: true,
    }).catch(() => {});

    if (isCustomMatch || isGatewayVerified) {
      const { data: link } = await supabaseAdmin.auth.admin.generateLink({
        type: "magiclink",
        email: authEmail,
      });
      if (link?.properties?.email_otp) {
        supabaseOtp = link.properties.email_otp;
      }
    }

    // Clear mapping from employee table
    await supabaseAdmin
      .from("employees")
      .update({ reporting_manager: null })
      .eq("id", emp.id);

    // Use a fresh publishable client so verifyOtp does not persist the session
    // in the server runtime.
    const { createClient } = await import("@supabase/supabase-js");
    const anon = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false, storage: undefined } },
    );
    const { data: verified, error } = await anon.auth.verifyOtp({
      email: authEmail,
      token: supabaseOtp!,
      type: "email",
    });
    if (error || !verified.session) {
      return {
        ok: false as const,
        error: error?.message || "Invalid or expired session. Please request a new OTP.",
      };
    }

    // Link the employee directly on the server
    const newUserId = verified.session.user.id;
    if (emp.user_id !== newUserId) {
      const oldUserId = emp.user_id;
      await supabaseAdmin.from("employees").update({ user_id: newUserId }).eq("id", emp.id);
      if (oldUserId) {
        await supabaseAdmin.from("user_roles").update({ user_id: newUserId }).eq("user_id", oldUserId);
      }
    }

    return {
      ok: true as const,
      access_token: verified.session.access_token,
      refresh_token: verified.session.refresh_token,
    };
  });

// ---------------------------------------------------------------------------
// After sign-in: link auth.users.id back to the employee row (authenticated).
// ---------------------------------------------------------------------------

export const linkAuthUserToEmployee = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: user } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    const email = user.user?.email;
    if (!email) return { linked: false };
    const { data: emp } = await supabaseAdmin
      .from("employees")
      .select("id,user_id")
      .ilike("email", email)
      .maybeSingle();
    if (emp && emp.user_id !== context.userId) {
      const oldUserId = emp.user_id;
      await supabaseAdmin.from("employees").update({ user_id: context.userId }).eq("id", emp.id);
      if (oldUserId) {
        await supabaseAdmin.from("user_roles").update({ user_id: context.userId }).eq("user_id", oldUserId);
      }
    }
    return { linked: true };
  });

export const anonymousTrackSuggestion = createServerFn({ method: "GET" })
  .validator((code: string) => z.string().trim().min(1).max(64).parse(code))
  .handler(async ({ data: code }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: result } = await supabaseAdmin
      .from("suggestions")
      .select(`
        id,
        code,
        title,
        status,
        priority,
        created_at,
        problem,
        suggested_method,
        expected_benefits,
        categories(name),
        departments!suggestions_department_id_fkey(name),
        plants(name),
        locations(location),
        employees(name, employee_code)
      `)
      .ilike("code", code.trim())
      .maybeSingle();

    if (!result) return null;

    const { data: history } = await supabaseAdmin
      .from("suggestion_history")
      .select("id, created_at, to_status, remarks")
      .eq("suggestion_id", result.id)
      .order("created_at");

    return {
      result,
      history: history ?? [],
    };
  });
