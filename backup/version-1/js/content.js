/* content.js: every word the game teaches. Change lessons and quiz questions here. */
window.TQ = { stages: [], W: 720, H: 540 };

TQ.lessons = [
{ id:'import', name:'Design import', goal:'Catch the six input files. Dodge the corrupt ones.',
  what:'Physical design turns a list of connected gates (the netlist) into real shapes that a factory can print. It starts by loading the right input files and checking that they are clean.',
  ideas:[
    ['Netlist (.v)','The gates and the wires between them, produced by logic synthesis.'],
    ['Liberty (.lib)','Delay, power and setup/hold numbers for every cell, at each process, voltage and temperature corner.'],
    ['LEF (cell and tech)','The outline and pin positions of each cell, plus the metal layers and their basic rules.'],
    ['SDC','The timing goals: clock period, input and output delays, exceptions.'],
    ['UPF','The power intent: supplies, voltage domains, isolation, power switches.']],
  play:'Move with the left and right arrow keys, or drag. Catch each good file once. A corrupt file costs one respin.',
  tools:'Innovus: init_design, checkDesign, check_timing. OpenROAD: read_lef, read_liberty, read_verilog, read_sdc.',
  real:'If a netlist has floating inputs, multiple drivers or an unconstrained clock, every later step is wasted work. That is why engineers run sanity checks first.',
  quiz:[
    {q:'Which file tells the tool the clock period?',a:['SDC','LEF','Netlist'],why:'SDC holds the timing constraints, including create_clock.'},
    {q:'What does a LEF file describe?',a:['Cell outlines, pins and metal layers','Cell delay and power','The logic function in RTL'],why:'LEF is the abstract physical view. Delay and power live in the .lib file.'}]},

{ id:'floorplan', name:'Floorplanning', goal:'Place the four macros so the standard cells get one clean open area.',
  what:'The floorplan fixes the size of the chip core and where the big blocks (macros, such as memories) sit. A poor floorplan cannot be rescued later.',
  ideas:[
    ['Macros go to the edges','This leaves one large open area in the middle for the standard cells.'],
    ['Halo','An empty margin around each macro, so that wires can reach its pins.'],
    ['Pins face the core','Macro pins should point to the open area, not to the chip boundary.'],
    ['Utilisation','Standard cell area divided by the area available to it. About 60 to 75% is a comfortable start; much higher causes congestion.']],
  play:'Drag a macro to move it. Press R, double-tap it or use the Rotate button to turn it. Make every check green, then press Run checks.',
  tools:'Innovus: floorPlan, addHaloToBlock. OpenROAD: initialize_floorplan, macro placement.',
  real:'Real floorplans also place IO pads or pins, add tap cells and end-cap cells, and are often redone several times after congestion and timing reports.',
  quiz:[
    {q:'Why are macros usually placed near the edges?',a:['To keep one open area for standard cells','To make the chip heavier at the sides','Because memories need no power'],why:'A single open area means shorter wires and fewer blocked routes.'},
    {q:'Cells need 60 units of area and 80 are available. What is the utilisation?',a:['75%','133%','20%'],why:'60 / 80 = 0.75, so 75%.'}]},

{ id:'power', name:'Power planning', goal:'Add power straps until the worst IR drop is within 5%.',
  what:'Every gate needs supply voltage. Power travels in from a ring at the edge, along wide metal straps, and down to the cell rows. The metal has resistance, so some voltage is lost on the way.',
  ideas:[
    ['IR drop','Voltage lost = current x resistance. Gates that receive less voltage switch more slowly.'],
    ['Rings, straps, rails','Rings go around the core, straps cross it, and rails feed each row of cells.'],
    ['Use the thick top metals','They have the lowest resistance, so they carry the straps.'],
    ['Electromigration','Too much current in a thin wire slowly moves its metal atoms until it fails. Wider straps prevent it.']],
  play:'Tap a dotted track to add or remove a strap (each one is a VDD and VSS pair). Bright areas are starved of power. Straps use up routing space, so you have a limited number.',
  tools:'Innovus: addRing, addStripe, sroute. OpenROAD: pdngen, analyze_power_grid. Signoff: Voltus or RedHawk.',
  real:'The heat map here is solved from a real resistor grid each time you add a strap, which is a small version of what IR drop tools do. Real chips also add decap cells for sudden current demand.',
  quiz:[
    {q:'What is the effect of high IR drop on a gate?',a:['It switches more slowly','It switches faster','It has no effect on timing'],why:'Lower supply voltage means less drive current, so delay goes up.'},
    {q:'Why not cover the whole chip with power straps?',a:['Signal wires need the metal too','Straps make IR drop worse','Straps are not allowed to cross'],why:'Every strap takes routing tracks away from signals.'}]},

{ id:'placement', name:'Placement', goal:'Swap cells until the total wire length is under the target.',
  what:'Placement gives each standard cell a legal spot in the rows. Connected cells should sit close together, because shorter wires are faster and use less power.',
  ideas:[
    ['Global, then detailed','First the tool spreads cells roughly, then it snaps them into legal row positions (legalisation).'],
    ['HPWL','Half-perimeter wire length: half the outline of the box around a net. It is the quick estimate tools use.'],
    ['Timing-driven','Nets on the slowest paths get extra weight, so their cells are pulled closer.'],
    ['Congestion','If too many wires need the same area, the router fails. Cells are then spread out.']],
  play:'Drag a cell onto another spot to move or swap it. Lines show the connections. The thick red line is timing-critical and counts three times. Hint costs points.',
  tools:'Innovus: place_opt_design. ICC2: place_opt. OpenROAD: global_placement, detailed_placement.',
  real:'A real block has hundreds of thousands of cells, and scan chains are reordered here so that test wiring stays short.',
  quiz:[
    {q:'What does legalisation do?',a:['Snaps cells into rows with no overlaps','Checks the software licence','Adds the clock tree'],why:'Global placement can overlap cells. Legalisation puts them on legal row sites.'},
    {q:'A net fits in a box 30 wide and 10 tall. What is its HPWL?',a:['40','80','300'],why:'Half the perimeter is width + height = 30 + 10 = 40.'}]},

{ id:'cts', name:'Clock tree synthesis', goal:'Make the clock reach all four flop groups at almost the same time.',
  what:'The clock must reach thousands of flip-flops together. Clock tree synthesis (CTS) builds a balanced tree of wires and buffers from the clock source to every flop.',
  ideas:[
    ['Skew','The difference between the latest and the earliest arrival. Smaller is easier.'],
    ['Insertion delay','The time from clock source to flop. A long tree is hurt more by on-chip variation.'],
    ['Buffers','They drive heavy loads and keep the clock edge sharp, but add delay and power.'],
    ['Balance by delay, not length','A branch with more flops is slower, so the split point must move towards it.']],
  play:'Drag the three round split points sideways. Tap a triangle site to add or remove a buffer. Watch the arrival bars and line them up.',
  tools:'Innovus: ccopt_design. ICC2: clock_opt. OpenROAD: clock_tree_synthesis (TritonCTS).',
  real:'Before CTS the clock is treated as ideal. After CTS the real skew is used, so hold violations usually appear for the first time here.',
  quiz:[
    {q:'The clock arrives at 210 ps at one flop and 250 ps at another. What is the skew?',a:['40 ps','460 ps','230 ps'],why:'Skew is the difference: 250 - 210 = 40 ps.'},
    {q:'Which violations usually show up for the first time after CTS?',a:['Hold violations','LEF violations','Netlist syntax errors'],why:'Real skew replaces the ideal clock, and skew can break hold.'}]},

{ id:'routing', name:'Routing', goal:'Connect every pair of matching pins without a short.',
  what:'Routing draws the real metal wires. Each metal layer runs mostly in one direction, and vias connect one layer to the next.',
  ideas:[
    ['Preferred direction','Here blue metal runs sideways and red metal runs up and down, so they can cross safely.'],
    ['Via','A small vertical plug joining two layers. Every turn you make drops one.'],
    ['Short','Two different nets touching on the same layer. The chip is broken.'],
    ['Global, then detailed','First plan rough regions, then draw exact tracks. Failed nets are ripped up and rerouted.']],
  play:'Pick a pin, then steer with the arrow keys or drag. You may cross a wire at right angles, but never run along it or turn on it. Sparks (crosstalk noise) destroy the wire you are drawing.',
  tools:'Innovus: routeDesign. ICC2: route_auto. OpenROAD: global_route, detailed_route (TritonRoute).',
  real:'In real silicon, crosstalk comes from wires running side by side, not from moving sparks. Routers fix it with extra spacing, shielding or by changing layers.',
  quiz:[
    {q:'Two wires cross, one on metal 2 and one on metal 3, with no via. Is it a short?',a:['No, they are on different layers','Yes, always','Only when the clock is high'],why:'Insulator separates the layers. Only a via joins them.'},
    {q:'What reduces crosstalk between two long parallel wires?',a:['More spacing or a shield wire','Longer parallel length','Removing all vias'],why:'More distance or a grounded shield lowers the coupling capacitance.'}]},

{ id:'timing', name:'Static timing analysis', goal:'Make every path end between the hold line and the setup line.',
  what:'Static timing analysis (STA) adds up delays along each path between flops and checks them against the clock. Wire resistance and capacitance are first extracted from the finished layout (SPEF).',
  ideas:[
    ['Setup','Data must arrive before the next clock edge, with a margin. Too slow means a setup violation.'],
    ['Hold','Data must not change too soon after the clock edge. Too fast means a hold violation.'],
    ['Slack','Required time compared with arrival time. Negative slack is a violation. WNS is the worst one.'],
    ['ECO fixes','Setup: bigger gates or low-Vt cells. Hold: add delay buffers.']],
  play:'Choose a tool, then tap a gate. Upsize and Low-Vt make a gate faster but use power. Hold buffer adds delay to a path. Stay inside the power budget.',
  tools:'PrimeTime: report_timing, fix_eco_timing. Tempus. OpenROAD: report_checks, repair_timing.',
  real:'Signoff repeats this for many modes and corners: setup at the slow corners and hold at the fast ones, with margins for on-chip variation. This stage uses one delay per path to keep it clear.',
  quiz:[
    {q:'A chip has a hold violation. Does a slower clock fix it?',a:['No, hold does not depend on the clock period','Yes, always','Only at low temperature'],why:'Hold compares two events at the same clock edge, so the period does not matter.'},
    {q:'Data must arrive by 950 ps and arrives at 980 ps. What is the setup slack?',a:['-30 ps','+30 ps','1930 ps'],why:'Setup slack = required - arrival = 950 - 980 = -30 ps, a violation.'}]},

{ id:'verify', name:'DRC and LVS', goal:'Flag every layout error before it scrolls off the screen.',
  what:'Physical verification checks the finished drawing. DRC asks "can the factory print this?" LVS asks "does the drawing match the netlist?"',
  ideas:[
    ['Spacing and width (DRC)','Wires too close may merge. Wires too thin may break.'],
    ['Via enclosure (DRC)','Metal must cover the via fully, or the contact may fail.'],
    ['Open and short (LVS)','A broken wire, or two nets joined by mistake. The layout no longer matches the netlist.'],
    ['Antenna','A long wire collects charge during etching and can damage a gate. Fix it by jumping layers or adding a diode.']],
  play:'Tap an error to flag it, or move the crosshair with the arrow keys and press Space. A missed error costs one respin. Five false alarms also cost one.',
  tools:'Signoff: Calibre, IC Validator, Pegasus. Open source: KLayout and Magic for DRC, Netgen for LVS.',
  real:'A modern rule deck holds thousands of rules. The tools find the errors automatically. The engineer has to understand and fix them.',
  quiz:[
    {q:'A layout passes DRC. Can it still fail LVS?',a:['Yes, it may be printable but wired wrongly','No, never','Only for analog chips'],why:'DRC checks shapes. LVS checks that the connections match the netlist.'},
    {q:'What can fix an antenna violation?',a:['Jump to a higher metal layer or add a diode','Make the wire longer','Raise the clock speed'],why:'Both stop charge on the long wire from reaching the gate during manufacture.'}]},

{ id:'tapeout', name:'Signoff and tapeout', goal:'Read each signoff report. Sign it off, or send it back.',
  what:'Tapeout is the moment the final layout file (GDSII or OASIS) goes to the factory. Masks cost a fortune, so every report must be clean first.',
  ideas:[
    ['The signoff list','Timing, DRC, LVS, antenna, IR drop, electromigration, metal density, logic equivalence.'],
    ['Metal fill','Dummy metal is added so that each area has enough metal to be polished flat.'],
    ['Respin','If a bug is found after tapeout, new masks are needed. It costs months and a great deal of money.'],
    ['Waiver','A known, reviewed violation that the foundry agrees to accept. It is never a guess.']],
  play:'Press the right arrow (or Sign off) if the report is clean. Press the left arrow (or Send back) if it is not. Each wrong call costs one respin, and the clock gets faster.',
  tools:'Innovus: streamOut, addMetalFill. KLayout: GDS merge. Formality or Conformal for logic equivalence.',
  real:'The name comes from the days when the finished design was sent to the factory on a reel of magnetic tape.',
  quiz:[
    {q:'Which file is sent to the factory?',a:['GDSII or OASIS','The RTL code','The SDC file'],why:'GDSII and OASIS hold the final polygons on each layer.'},
    {q:'Why is dummy metal fill added?',a:['To keep the surface flat during polishing','To make the chip run faster','To hide the design'],why:'Chemical-mechanical polishing needs an even metal density.'}]}
];

/* Signoff cards for the final stage. ok:true means it is safe to sign off. */
TQ.cards = [
 {t:'Setup timing',l:['Slow corner, 0.72 V, 125 C','WNS   -0.018 ns','Failing endpoints   7'],ok:false,w:'Negative setup slack. Those seven paths miss the clock edge.'},
 {t:'Setup timing',l:['Slow corner, 0.72 V, 125 C','WNS   +0.011 ns','Failing endpoints   0'],ok:true,w:'Slack is positive and nothing fails. Clean.'},
 {t:'Hold timing',l:['Fast corner, 0.88 V, -40 C','Worst hold slack   -0.004 ns','Failing endpoints   2'],ok:false,w:'Even a tiny hold violation is fatal. A slower clock cannot fix it.'},
 {t:'Hold timing',l:['Fast corner, 0.88 V, -40 C','Worst hold slack   +0.006 ns','Failing endpoints   0'],ok:true,w:'Small but positive. That is a pass.'},
 {t:'DRC summary',l:['Rules checked   2,614','Violations   0'],ok:true,w:'Zero violations. The factory can print it.'},
 {t:'DRC summary',l:['Rules checked   2,614','M3 spacing violations   3'],ok:false,w:'Three spacing errors could become shorts.'},
 {t:'LVS result',l:['Devices matched   all','Nets matched   all','Result   CORRECT'],ok:true,w:'The layout matches the netlist.'},
 {t:'LVS result',l:['Layout nets   48,210','Schematic nets   48,211','Result   INCORRECT'],ok:false,w:'One net fewer in the layout: two nets are shorted together.'},
 {t:'Antenna check',l:['Allowed ratio   400','Worst ratio   655','Net   u_core/n218'],ok:false,w:'Above the limit. Add a diode or jump to a higher metal.'},
 {t:'Antenna check',l:['Allowed ratio   400','Worst ratio   312'],ok:true,w:'Below the limit. Clean.'},
 {t:'Static IR drop',l:['Limit   5.0% of VDD','Worst drop   3.1%'],ok:true,w:'Inside the limit, so gates get enough voltage.'},
 {t:'Static IR drop',l:['Limit   5.0% of VDD','Worst drop   7.8%'],ok:false,w:'Too much voltage is lost. Add straps near the hot spot.'},
 {t:'Electromigration',l:['Allowed current   100%','Worst wire   124% of allowed'],ok:false,w:'That wire would wear out early. Widen it or add vias.'},
 {t:'Metal density',l:['Window minimum   20%','Lowest window, M4   11%'],ok:false,w:'Too empty for polishing. Add metal fill.'},
 {t:'Metal density',l:['Allowed   20% to 80%','Measured   34% to 61%'],ok:true,w:'Every window is inside the range.'},
 {t:'Logic equivalence',l:['Compare points   91,402','Not equivalent   0','Unmapped   0'],ok:true,w:'Optimisation and ECOs did not change the logic.'},
 {t:'Logic equivalence',l:['Compare points   91,402','Not equivalent   1'],ok:false,w:'An ECO changed the function. One is enough to break the chip.'},
 {t:'Clock report',l:['Skew target   50 ps','Global skew   38 ps','Clock slew violations   0'],ok:true,w:'Skew and slew are inside target.'},
 {t:'Routing status',l:['Nets routed   99.98%','Open nets   9'],ok:false,w:'Nine nets are not connected. 99.98% is not finished.'},
 {t:'GDSII merge',l:['Standard cells merged   yes','SRAM layout   MISSING (empty box)'],ok:false,w:'The memory would be blank on silicon. Merge its GDS first.'}
];
