const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://hjnctinqgpxsoiocljax.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhqbmN0aW5xZ3B4c29pb2NsamF4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4MzU3NTc3OCwiZXhwIjoyMDk5MTUxNzc4fQ.lLgu56baDXNIs9JBXCERhD3ZcmLodwklE18uHl3HgN8';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const demoItems = [
  // 1. Productivity - Implemented
  {
    code_suffix: "000041",
    cat_match: "Productivity",
    title: "Automated Pneumatic Scrap Ejection System on Stamping Die",
    problem: "Manual scrap removal between stamping strokes requires operator to use tongs, causing cycle time delay and hand fatigue.",
    current_method: "Operator manually picks scrap after every 4 strokes with brass tongs.",
    suggested_method: "Mount synchronized pneumatic air-blast nozzle triggered by press TDC cam limit switch to blow scrap directly into chute.",
    expected_benefits: "Cycle time reduced by 4.5 seconds per stroke. Eliminates operator reaching into die area.",
    expected_saving: 240000,
    implementation_cost: 35000,
    actual_cost: 32500,
    actual_benefits: "Achieved 4.2 sec cycle time reduction, zero die jams, net annual power & labor savings of ₹2.4 Lakhs.",
    priority: "high",
    status: "implemented",
    completed_at: "2026-11-20T10:00:00Z"
  },
  // 2. Safety - Implemented
  {
    code_suffix: "000042",
    cat_match: "Safety",
    title: "Machine Safety Light Curtain on 250T Stamping Press",
    problem: "Existing mechanical gate barrier was frequently bypassed during tool setting, posing high risk of hand entrapment.",
    current_method: "Single hinged wire mesh guard with interlock switch.",
    suggested_method: "Install Type 4 safety optical light curtains wired to dual-channel safety relay with automatic brake stoppage.",
    expected_benefits: "100% compliance with ISO 45001 machine safety standards. Instant emergency stop on beam break.",
    expected_saving: 0,
    implementation_cost: 45000,
    actual_cost: 42000,
    actual_benefits: "Zero safety incidents or near misses recorded in 90 days. Improved operator ergonomics.",
    priority: "critical",
    status: "implemented",
    completed_at: "2026-11-18T14:30:00Z"
  },
  // 3. Quality / Poka-Yoke - Implemented
  {
    code_suffix: "000043",
    cat_match: "Quality",
    title: "Color-Coded Optical Sensor Poka-Yoke on Wiring Harness Insertion",
    problem: "Operators occasionally swapped Red (+12V) and Black (GND) terminals on IDU controller connector, causing PCB burnout in testing.",
    current_method: "Visual inspection by assembler followed by line QA testing.",
    suggested_method: "Install optical color recognition sensor jig that only unlocks crimping clamp when correct terminal sequence is verified.",
    expected_benefits: "Customer assembly line PPM reduced from 120 PPM to 0 PPM. Zero burnt PCBs.",
    expected_saving: 180000,
    implementation_cost: 22000,
    actual_cost: 19800,
    actual_benefits: "100% defect-free harness assembly across 45,000 units produced. Saved ₹1.8 Lakh rework costs.",
    priority: "high",
    status: "implemented",
    completed_at: "2026-11-15T09:00:00Z"
  },
  // 4. Environment / 5S - Implemented
  {
    code_suffix: "000044",
    cat_match: "Environment",
    title: "Solar Daylight Piping in Header Shop & Warehouse",
    problem: "High electricity consumption during daytime shifts due to continuous 400W metal-halide high bay lamps.",
    current_method: "Artificial lighting kept on continuously 24 hours.",
    suggested_method: "Install 12 high-reflectance prismatic tubular skylights on roof sheet to channel natural sunlight onto shop floor.",
    expected_benefits: "Save 450 units of electricity per day during daylight hours (8 AM - 5 PM).",
    expected_saving: 160000,
    implementation_cost: 80000,
    actual_cost: 76000,
    actual_benefits: "Saved 1,400 kWh/month. Reduced ambient heat inside shop floor by 2°C.",
    priority: "medium",
    status: "implemented",
    completed_at: "2026-11-12T16:00:00Z"
  },
  // 5. Automation & Digitization - Implemented
  {
    code_suffix: "000045",
    cat_match: "Automation",
    title: "IoT Vibration & Temperature Sensor on Main Compressor",
    problem: "Unscheduled breakdown of screw compressor motor bearing caused 3 hours of plant air loss last quarter.",
    current_method: "Monthly manual vibration check with handheld pen meter.",
    suggested_method: "Install continuous LoRaWAN wireless 3-axis vibration and temperature node with automated SMS/email alerts on threshold breach.",
    expected_benefits: "Predictive maintenance alerts 2 weeks prior to bearing seizure. Zero unplanned air downtime.",
    expected_saving: 350000,
    implementation_cost: 40000,
    actual_cost: 38000,
    actual_benefits: "Successfully caught high bearing vibration at 4.8 mm/s before failure; scheduled planned changeover on Sunday.",
    priority: "high",
    status: "implemented",
    completed_at: "2026-11-10T11:00:00Z"
  },
  // 6. Maintenance - Implemented
  {
    code_suffix: "000046",
    cat_match: "Maintenance",
    title: "Coolant Centrifugal Recycling & Tramp Oil Skimmer",
    problem: "CNC coolant contaminated with hydraulic tramp oil led to bad odor, bacterial growth, and monthly fluid dumping.",
    current_method: "Complete coolant drain and recharge every 30 days.",
    suggested_method: "Install mobile disc-tube tramp oil skimmer and aeration filtration cart.",
    expected_benefits: "Extend cutting fluid life from 30 days to 180 days. Reduce disposal cost.",
    expected_saving: 320000,
    implementation_cost: 150000,
    actual_cost: 145000,
    actual_benefits: "Coolant dumping reduced by 80%. Surface finish on machined parts improved by 15%.",
    priority: "medium",
    status: "implemented",
    completed_at: "2026-11-08T15:00:00Z"
  },
  // 7. Material Flow - Implemented
  {
    code_suffix: "000047",
    cat_match: "Material Flow",
    title: "Gravity Roller Conveyor for Header Pipe Bin Transfer",
    problem: "Forklift repeatedly called to move bins 15 meters from cutting machine to brazing jig, causing aisle traffic.",
    current_method: "Pallet truck or forklift transport in batches.",
    suggested_method: "Fabricate mild steel 3-degree inclined gravity skate wheel conveyor with foot release stopper.",
    expected_benefits: "Continuous piece flow (one-piece flow) without forklift dependency.",
    expected_saving: 95000,
    implementation_cost: 18000,
    actual_cost: 16500,
    actual_benefits: "Forklift movement eliminated on Line 1. WIP inventory reduced by 40 bins.",
    priority: "medium",
    status: "implemented",
    completed_at: "2026-11-04T12:00:00Z"
  },
  // 8. Employee Welfare - Implemented
  {
    code_suffix: "000048",
    cat_match: "Employee Welfare",
    title: "Chilled RO Water Dispenser in Stamping Shop Bay 3",
    problem: "Stamping operators walked 120 meters outside the bay to main canteen just to fetch drinking water.",
    current_method: "Single water cooler outside gate 2.",
    suggested_method: "Install stainless steel 100 LPH RO water cooler inside Stamping bay with hygienic push pedals.",
    expected_benefits: "Saves 15 minutes of operator transit per shift and prevents dehydration in summer.",
    expected_saving: 0,
    implementation_cost: 32000,
    actual_cost: 31000,
    actual_benefits: "Improved workforce satisfaction score by 22%; zero fatigue downtime during peak heat.",
    priority: "low",
    status: "implemented",
    completed_at: "2026-11-01T10:00:00Z"
  },
  // 9. Productivity - Approved / Implementation
  {
    code_suffix: "000049",
    cat_match: "Productivity",
    title: "Rapid Die Change (SMED) Magnetic Clamp System",
    problem: "Bolting and unbolting dies with hand torque wrenches takes 45 minutes on the 400T press.",
    current_method: "Manual T-bolt clamping.",
    suggested_method: "Install electro-permanent magnetic clamping plates with push-button activation and interlock.",
    expected_benefits: "Reduce die changeover time from 45 minutes to 8 minutes, boosting line OEE.",
    expected_saving: 480000,
    implementation_cost: 120000,
    priority: "high",
    status: "implementation"
  },
  // 10. Quality - Approved / Implementation
  {
    code_suffix: "000050",
    cat_match: "Quality",
    title: "Weight-based In-line Checkweigher on Hardware Packaging Line",
    problem: "Occasional customer complaints of missing 2x M6 screws in accessory kits.",
    current_method: "Operator manual count into polybag.",
    suggested_method: "Integrate high-precision digital dynamic load cell checkweigher with pneumatic reject arm.",
    expected_benefits: "Eliminate incomplete kit shipments 100%.",
    expected_saving: 120000,
    implementation_cost: 65000,
    priority: "high",
    status: "implementation"
  },
  // 11. Safety - Approved
  {
    code_suffix: "000051",
    cat_match: "Safety",
    title: "Anti-slip Heavy Duty Fiberglass Grating on Coolant Walkways",
    problem: "Aluminium tread plate gets slippery when oil mist condenses on floor near CNC milling stations.",
    current_method: "Rubber runner mats that curl at edges.",
    suggested_method: "Install grit-coated FRP walkway grating with drainage channels underneath.",
    expected_benefits: "Zero slip, trip, and fall hazards. Chemical and oil resistant.",
    expected_saving: 0,
    implementation_cost: 28000,
    priority: "critical",
    status: "approved"
  },
  // 12. Automation - Approved
  {
    code_suffix: "000052",
    cat_match: "Automation",
    title: "QR Code Scanning on Final Inspection & Carton Dispatch",
    problem: "Dispatch packing lists are manually handwritten and cross-checked on paper.",
    current_method: "Pen and paper clipboard checklist.",
    suggested_method: "Barcode/QR handheld wireless Bluetooth scanners linked directly with ESP/ERP portal.",
    expected_benefits: "Error-free carton scanning, instant dispatch invoice generation.",
    expected_saving: 140000,
    implementation_cost: 25000,
    priority: "medium",
    status: "approved"
  },
  // 13. Environment - Approved
  {
    code_suffix: "000053",
    cat_match: "Environment",
    title: "Motor VFD Installation on Cooling Tower Water Pumps",
    problem: "Cooling pumps run at fixed 100% RPM regardless of winter ambient temperature.",
    current_method: "Direct On-Line (DOL) motor starters without speed modulation.",
    suggested_method: "Retrofit 22kW Variable Frequency Drives (VFD) controlled by return water temperature sensor.",
    expected_benefits: "Reduce pump power consumption by 35% in mild/winter months.",
    expected_saving: 190000,
    implementation_cost: 85000,
    priority: "medium",
    status: "approved"
  },
  // 14. Maintenance - PE Review
  {
    code_suffix: "000054",
    cat_match: "Maintenance",
    title: "Modular Tool Trolley 5S Shadow Foam Cutouts",
    problem: "Mechanics take 10 minutes searching for misplaced Allen keys and torque sockets during breakdowns.",
    current_method: "Tools kept loose in steel toolboxes.",
    suggested_method: "High-density two-color EVA foam cutouts (red underneath, black top) for instant visual tool audit.",
    expected_benefits: "Tool search time cut from 10 min to 30 seconds. Prevents tools left inside machines.",
    expected_saving: 50000,
    implementation_cost: 12000,
    priority: "low",
    status: "pe_review"
  },
  // 15. Material Flow - PE Review
  {
    code_suffix: "000055",
    cat_match: "Material Flow",
    title: "Digital KANBAN Electronic Signboards on Sub-Assembly Feed",
    problem: "Manual card KANBANs occasionally get dropped or soaked in cutting oil.",
    current_method: "Laminated paper cards inserted in plastic sleeves.",
    suggested_method: "E-ink electronic shelf labels or 10-inch tablets displaying live buffer status.",
    expected_benefits: "Real-time replenishment callouts to storekeeper with zero lost cards.",
    expected_saving: 110000,
    implementation_cost: 45000,
    priority: "medium",
    status: "pe_review"
  },
  // 16. Employee Welfare - Dept Review
  {
    code_suffix: "000056",
    cat_match: "Employee Welfare",
    title: "Ergonomic Standing Mats with Gel Cushioning on Line 1",
    problem: "Assembly line operators stand on bare concrete for 8-hour shifts resulting in lower back strain.",
    current_method: "Bare epoxy industrial flooring.",
    suggested_method: "Install beveled-edge anti-fatigue polyurethane gel mats at all stationary assembly stations.",
    expected_benefits: "Reduces fatigue, lowers musculoskeletal complaints, improves worker comfort.",
    expected_saving: 0,
    implementation_cost: 35000,
    priority: "medium",
    status: "dept_review"
  },
  // 17. Quality - Submitted
  {
    code_suffix: "000057",
    cat_match: "Quality",
    title: "Digital Go/No-Go Gauge with Wireless Data Logging",
    problem: "Micrometer readings during hourly QA sampling are written on paper sheets and prone to transcription errors.",
    current_method: "Manual caliper measurement and paper QA sheet logging.",
    suggested_method: "Bluetooth-enabled digital calipers transmitting readings directly to tablet with SPC alarm.",
    expected_benefits: "Automated Cp/Cpk trend monitoring, zero transcription error.",
    expected_saving: 80000,
    implementation_cost: 20000,
    priority: "medium",
    status: "submitted"
  },
  // 18. Safety - Rejected
  {
    code_suffix: "000058",
    cat_match: "Safety",
    title: "Floor Marked Electric Scooter Lanes for Shop Floor Supervisors",
    problem: "Supervisors walk long distances across 200-meter plant bays.",
    current_method: "Walking on dedicated yellow pedestrian lanes.",
    suggested_method: "Provide rechargeable 2-wheel electric scooters inside the shop floor.",
    expected_benefits: "Faster supervisor transit between lines.",
    expected_saving: 0,
    implementation_cost: 75000,
    priority: "low",
    status: "rejected"
  }
];

async function seed() {
  console.log('Fetching system records...');
  const { data: emps } = await supabase.from('employees').select('id, employee_code, name, department_id, plant_id, location_id');
  const { data: cats } = await supabase.from('categories').select('id, name');
  const { data: plants } = await supabase.from('plants').select('id, name, location_id');
  const { data: depts } = await supabase.from('departments').select('id, name, plant_id');

  if (!emps || emps.length === 0) throw new Error('No employees found');
  if (!cats || cats.length === 0) throw new Error('No categories found');

  console.log(`Found ${emps.length} employees, ${cats.length} categories, ${plants.length} plants, ${depts.length} depts.`);

  const insertedSuggestions = [];

  for (let i = 0; i < demoItems.length; i++) {
    const item = demoItems[i];
    const emp = emps[i % emps.length];
    const cat = cats.find(c => c.name.toLowerCase().includes(item.cat_match.toLowerCase())) || cats[0];
    const plant = plants.find(p => p.id === emp.plant_id) || plants[0];
    const dept = depts.find(d => d.id === emp.department_id) || depts[0];

    const code = `SUG-2060-2026-${item.code_suffix}`;

    const record = {
      code,
      employee_id: emp.id,
      plant_id: emp.plant_id || plant.id,
      department_id: emp.department_id || dept.id,
      location_id: emp.location_id || plant.location_id,
      category_id: cat.id,
      title: item.title,
      problem: item.problem,
      current_method: item.current_method,
      suggested_method: item.suggested_method,
      expected_benefits: item.expected_benefits,
      expected_saving: item.expected_saving || null,
      implementation_cost: item.implementation_cost || null,
      actual_cost: item.actual_cost || null,
      actual_benefits: item.actual_benefits || null,
      completed_at: item.completed_at || null,
      priority: item.priority,
      status: item.status,
      created_at: new Date(Date.now() - (demoItems.length - i) * 86400000 * 2).toISOString(),
      updated_at: new Date().toISOString()
    };

    const { data, error } = await supabase.from('suggestions').upsert(record, { onConflict: 'code' }).select();
    if (error) {
      console.error(`Error inserting ${code}:`, error.message);
    } else {
      console.log(`Successfully added suggestion: ${code} - ${item.title.slice(0, 40)} [${item.status}]`);
      insertedSuggestions.push(data[0]);
    }
  }

  // Insert Best Suggestions
  console.log('\nSetting up Best Suggestions Showcase...');
  const implementedPokaYoke = insertedSuggestions.find(s => s.code.includes('000043'));
  const implementedPneumatic = insertedSuggestions.find(s => s.code.includes('000041'));
  const implementedSafety = insertedSuggestions.find(s => s.code.includes('000042'));

  if (implementedPokaYoke) {
    await supabase.from('best_suggestions').upsert({
      suggestion_id: implementedPokaYoke.id,
      category: 'foolproofing',
      month: 11,
      year: 2026,
      selection_reason: '100% elimination of wiring sequence errors and 0 customer PPM defect rate.'
    }, { onConflict: 'category,month,year' });
    console.log('✓ Best Foolproofing Suggestion registered!');
  }

  if (implementedPneumatic) {
    await supabase.from('best_suggestions').upsert({
      suggestion_id: implementedPneumatic.id,
      category: 'month',
      month: 11,
      year: 2026,
      selection_reason: 'Highest tangible cost saving of ₹2.4 Lakhs/yr and 4.2s cycle time improvement.'
    }, { onConflict: 'category,month,year' });
    console.log('✓ Best Suggestion of the Month registered!');
  }

  if (implementedSafety) {
    await supabase.from('best_suggestions').upsert({
      suggestion_id: implementedSafety.id,
      category: 'year',
      month: 11,
      year: 2026,
      selection_reason: 'Significant safety upgrade eliminating pinch point hazard on heavy stamping press.'
    }, { onConflict: 'category,month,year' });
    console.log('✓ Best Suggestion of the Year registered!');
  }

  console.log('\nDemo data setup completed successfully!');
}

seed().catch(err => {
  console.error('Seed script failed:', err);
  process.exit(1);
});
