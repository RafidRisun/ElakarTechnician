# Trade curriculum editorial audit

Owner exports received 2026-10-25. All four complete courses use the existing bilingual schema2 catalog. See [source coverage](course-sources.md) and [publication manifest](course-publication-manifest.json). The following per-trade audit records source sections, diagram meanings, safety corrections and all125 source question/key decisions.


---

# Electrician publication audit

Date: 2026-10-25. Draft: electrician.json. Course: fundamental-electrician / Electrician / fundamental, schema 2.
Frozen authoring result: 4 logical lessons, 67 content blocks, 3 quiz groups (10/10/5), 25 questions and 6 original diagrams. All visible authored fields, table cells, question stems, options and diagram explanations have English/Bengali pairs.

## Source and section coverage

All nine electrician PDF text exports were read, including all three complete answer keys. Original neon/fan PDF renders and all six supplied PNG diagrams were inspected visually. Exact PDF/image hashes and paths remain in source/inventory.json; parent owns asset import. Expo 58 versioned reference was read before authoring; no runtime/SDK changes were made.

| PDF part | Destination and preserved sections |
| --- | --- |
| electrician lesson 1.1 | electrician-tools-and-wires: introduction; three conductors; all safety topics; original 3-row identification table; completed circuit, casing fault, earth and fuse/breaker theory; original wire image |
| electrician lesson 1.2 | Same logical lesson: tester purpose/principle; dry conditions, ratings and physical integrity; pre/post instrument proving, grip/probe hazards, glow/no-glow interpretation, rejection of grounding adjustment, secure final proving-dead process; original neon image |
| electrician lesson 1.3 | Same logical lesson: voltage/resistance/current purposes; lead/range/guard/overload precautions; all six operation themes (lead sockets, function, circuit state, probe placement, display/OL, power-off) safely adapted; original meter image |
| electrician lesson 2 | electrician-combined-switch-socket: introduction; all five terminal roles; isolation/test/strip precautions; preparation, earth, neutral, phase, bridge and secure mounting; OFF/ON circuit theory; original socket image |
| electrician lesson 3 | electrician-switchboard: introduction; fuse, indicator, switches, regulator, two-pin socket; isolation/tightening precautions; all seven functional paths including phase/indicator, common rail, lamps, fan/regulator, socket and neutral/ceiling return; original board image; indicator diagnosis and tug-test material from quiz made explicit |
| electrician lesson 4 | electrician-ceiling-fan: introduction; all six component categories; isolation/support/height topics; downrod, blades, suspension, electrical connections, canopies and commissioning; capacitor role and both symptom cases; reverse/wobble/click troubleshooting; original fan image |
| electrician lesson 1 quiz | First group, complete 10 questions; source ordering retained with documented safe rewrites |
| electrician lesson 2 and 3 quiz | Combined second group, complete 10 questions; both lesson IDs remain in order |
| electrician lesson 4 quiz | Third group, complete 5 questions; source ordering retained |

## Body and diagram corrections

These are corrections to source claims, not omitted curriculum. All apply equally in Bengali.

- All unknown conductors remain live until every feed is securely isolated, reconnection prevented and a competent person proves dead at the work point using an appropriate two-pole detector/test lamp, proved before/after (preferably compatible proving unit). Replaced neon/ordinary multimeter-zero, room-MCB-off and fan-switch-off claims of safety.
- Neon body coupling is taught as operating theory/limitation, without a live probing sequence. Removed wall touching, shoe removal or any deliberate body-to-earth improvement. No glow cannot identify neutral/off. Removed presumed right-hand live socket position. Glowing casing is a possible hazardous condition requiring isolation/assessment, not conclusive diagnosis.
- Neutral is a normal load-current return and can be hazardous. Colour examples are not universal Bangladesh/UK legal standards or identification proof. Required earth stays intact; Class II distinction added. Earth supports designed protective disconnection depending on the installation; no guaranteed breaker trip or guaranteed body-current avoidance.
- Source plain-yellow earth illustrations are preserved unmodified but explicitly disclaimed as reliable earth identification. The correct green-and-yellow identification is explained.
- Meter suitability needs CAT, voltage/environment rating, intact leads, function, range and sockets. A 600 V dial position is not sufficient. Resistance/continuity only after isolation/proving dead/stored-energy control; danger includes shock/arcing/burns. COM/VΩ roles explained, current input use distinguished, and meter-in-current-across-supply prohibited. Continuity symbol corrected from Wi-Fi. OL interpretation is function/model dependent, not an automatic instruction to change a live range.
- All original neon/meter mains-probing images have a bilingual warning immediately BEFORE the image and a limitations legend after it. Meter display 120.0 is explicitly illustrative, not Bangladesh mains or diagnostic target. No beginner live mains probing taught.
- L1/L2 definitions apply only to this source example; actual COM/L1/L2 and internal links vary. P in supplied socket image explained as source phase equivalent to text L. Removed universal top/bottom terminal inference. 10 mm strip length retained as non-universal source example; actual manufacturer length/torque/capacity is required.
- The switchboard's black common load return is incorrectly marked with an earth symbol in the original image. A prominent bilingual correction BEFORE the image states these loads need neutral, never earth; no neutral-earth bridge at board/socket. Image explicitly retained for critique, NOT as wiring reference. Legend explains red/black paths, all labels, incomplete protective-earth depiction and non-universal paired protective/switching devices.
- Two-pin socket cannot provide required Class I earth. Regulator is not universally a variable resistor; resistive/capacitive/electronic possibilities and model compatibility explained. Fuse protection depends on rating/design. Dark indicator does not prove dead; other faults remain possible.
- Replaced universal fan 15 kg support and 2.1 m/7 ft clearance with exact model/load/structure/fixing/clearance and applicable local requirements; numbers survive only as rejected universal source examples. Stable access and assistance added.
- Fan capacitor 2.5/3.5 µF are source examples, not replacement values; exact capacitance/voltage/type required. Stored charge requires competent model-specific procedure and verification, without improvised resistor/direct-short/universal wait instructions.
- Fan assembly retains split pins, matched blade fastening, suspension bush and canopy positioning under actual manufacturer instructions. Earthing is required when specified, not optional merely because building earth is absent; Class II distinction included. Fan diagram's incomplete winding/earth/colour mapping is explicitly disclaimed BEFORE and after image.
- Humming/stalling and slow running are possible capacitor symptoms, not certain diagnosis; winding/control/supply/bearing alternatives and isolation/referral retained. Reverse is not corrected by swapping a non-polar capacitor's two leads: exact direction control/winding diagram and qualified repair required. Clicking may involve wire/loose part contact; stop/isolate, correct clearance/routing without pulling conductors tight. Commissioning start sequence is model-specific, not universally lowest speed.

## Original image labels, dimensions and placement

| Asset | Geometry | Label coverage / interpretation |
| --- | --- | --- |
| electrician-lesson-1-1.png | 1408 × 1400 | Live, Neutral, Earth translated; source yellow-only identification and exposed copper limits explained |
| electrician-lesson-1-2.png | 4449 × 2489 | No embedded text; glowing pen/socket concept and body-coupling/mains limitations explained before/after |
| electrician-lesson-1-3.png | 1804 × 2000 | V~, DC V solid/dashed, Ω, sound/continuity, diode, A/mA, VΩ, COM, 120.0 translated/explained; safe-use limits before/after |
| electrician-lesson-2.png | 1493 × 1522 | L1, L2, P, N, earth symbol all translated; source-vs-actual-terminal distinction |
| electrician-lesson-3.png | 4352 × 3548 | Two pin Socket, Socket Switch, Fan Regulator, Fan Switch, both Light Switch labels, Indicator Light, Fuse translated; erroneous earth symbol explicitly corrected |
| electrician-lesson-4.png | 2816 × 3732 | Wire Connector, Capacitor and earth symbol translated; switch/regulator and incomplete winding/earth/colours explained |

Original geometry and pixels remain parent-owned imported assets; no redraw, crop or replacement image. Drawings are critiqued source illustrations, never universal installation instructions.

## Every source answer vs final answer

Letters correspond to A–D; final numeric indices are zero-based. All slots remain in the original question/option order. All 25 final correct choices have matching English/Bengali meanings. Reworded options preserve source slot roles except the expressly unsafe/false key meanings identified below.

| Group / Q | Source key | Final index / letter | Final correct meaning and changes |
| --- | --- | --- | --- |
| Tools 1 | B | 1 / B | Body/earth coupling principle, now explicitly a limitation and cannot prove dead; question no longer instructs touching cap |
| Tools 2 | C | 2 / C | SOURCE UNSAFE: C said touch wall; no safe source option. Replaced C with stop/no body-earth path/competent verified isolation and proving dead. Other slots remain unsafe distractors, not procedures |
| Tools 3 | B | 1 / B | Possible hazardous live casing; isolation/referral. Removed claim the indication proves a specific ground fault |
| Tools 4 | B | 1 / B | AC voltage plus correct CAT/voltage/range/inputs. Replaced fixed 250/600 V as universal suitability; framed for competent necessary testing |
| Tools 5 | C | 2 / C | COM, with exact-model qualification; black-lead conventional context instead of absolute every-instrument claim |
| Tools 6 | B | 1 / B | Continuity after isolation/proving dead/stored-energy control added to stem |
| Tools 7 | C | 2 / C | Brown in modern source example; verification qualification, no blanket code assertion |
| Tools 8 | C | 2 / C | Protective fault-current path assists designed disconnection; removed guarantee any breaker trips |
| Tools 9 | B | 1 / B | SOURCE FALSE INFERENCE: B said 0–2 V proves healthy/well-grounded. Reframed measured 0–2 V in stem; B now says it alone proves neither earthing nor safe isolation. Other option slots rewritten as false inferences |
| Tools 10 | B | 1 / B | Brown phase, blue neutral, green/yellow PE only after identification/isolation and actual diagram; earth required context added |
| Board 1 | B | 1 / B | L2 only in supplied example; no universal terminal convention |
| Board 2 | B | 1 / B | Incoming phase bypasses intended switch into socket L |
| Board 3 | B | 1 / B | L2 to socket L/P bridge with actual ratings/diagram; neutral-earth distractor remains incorrect |
| Board 4 | B | 1 / B | Intended fuse overcurrent/short-circuit protection, constrained by circuit/rating rather than unqualified complete-board guarantee |
| Board 5 | B | 1 / B | Protected phase distribution to intended common inputs; removed universal bottom-position rule; capacity qualified |
| Board 6 | C | 2 / C | Indicator requires phase+neutral; simple source-series regulator context prevents ambiguity with electronic controls |
| Board 7 | C | 2 / C | Compatible regulator input from fan switch output, actual terminal identification instead of universal top |
| Board 8 | B | 1 / B | Indicator failure/open neutral possible; same intended supply and uncertain diagnosis explicit; dark lamp not isolation proof |
| Board 9 | B | 1 / B | Neutral may stay at ceiling; mechanical switch interrupts phase; electronic variations acknowledged |
| Board 10 | B | 1 / B | Gentle retention check only after isolation/proving dead, supplements manufacturer tightening/inspection |
| Fan 1 | B | 1 / B | Specified backup retention prevents vibration releasing joint; model hardware qualification |
| Fan 2 | A | 0 / A | Specified matched blade fitting/tightening helps prevent wobble |
| Fan 3 | C | 2 / C | Hum/no start is possible failed-capacitor symptom, not unique diagnosis; unsafe smoke/reverse certainty removed from distractor framing |
| Fan 4 | C | 2 / C | Required marked PE terminal on Class I assembly, continuity verified; removed “if building earth exists” optional implication |
| Fan 5 | B | 1 / B | Contact within canopy possible, not certain; stop/isolate/prove dead, manufacturer routing/clearance rather than pull wires tight |

## Safety basis and validation

Editorial basis: previously verified HSE GS38, HSG85, INDG354 and Electrical Safety First guidance recorded in docs/course-sources.md and local safety references. Official GS38/HSG85 search results checked again on 2026-10-25: suitable test lamp/two-pole detector preferred for proving dead, secured isolation and pre/post proving. These support safety principles, not a claim that UK law applies in Bangladesh.

Additional manufacturer checks on 2026-10-25: [Hunter model-manual qualification and installation guidance](https://www.hunterfan.com/pages/how-to-install-a-ceiling-fan); [Hunter direction controls](https://support.hunterfan.com/hc/en-us/articles/115001396474-How-do-I-know-what-direction-to-set-my-ceiling-fan). These support exact-model instructions and actual reversing controls, not rewiring a capacitor to change direction. Non-polar capacitor lead symmetry is the technical reason for rejecting the source's swap-leads shortcut; no generic winding reconnection procedure is supplied.

Validation run: node scripts/validate-course-content.cjs --draft .local/course-implementation/publication/drafts/electrician.json
Result: PASS — 1 course, 4 lessons, 3 quizzes, 25 questions; bilingual fields, complete ordered grouped lesson coverage and all referenced assets checked. Numeric answer arrays independently inspected against all source keys. Semantic translation and each correct/distractor meaning reviewed editorially. No app/API suite, DB/process operation or device check run by this author; parent handles catalog integration and release checks.


Parent editorial review follow-up: English socket legend and Bengali critique wording clarified. No source key indices or group boundaries changed.


---

# Refrigerator course publication audit

Author scope: only `fridge.json` and this audit. Source spelling `refridgerator` is retained in source filenames; public course uses Refrigerator. Draft is one schema 2 object, ID `fundamental-fridge`, service `Fridge Mechanic`, fundamental badge. All learner-visible prose, headings, choices, captions and diagram explanations have full English and Bengali fields. Original image pixels remain the publisher's responsibility; source diagrams were visually inspected, not redrawn.

## Source coverage

All five complete single-page lesson PDF renders and all five supplied PNG diagrams were visually reviewed alongside the extracted text. Kerning artifacts such as `T erminals`, `e x act` and `W ater` were normalized. The source lessons contain lists and diagrams, no textual tables; no source table was omitted.

| PDF (under D:/Kaaj/pdf) | Draft lesson | Covered sections and preserved teaching |
| --- | --- | --- |
| refridgerator lesson 1.pdf | fridge-components-and-cycle | Introductory heat-transfer explanation; all seven component entries; original cycle diagram and all labels; compression, condensation, filtering, expansion, evaporation, repeat; thermostat cycling. Safety prerequisite made explicit to support source quiz Q10. |
| refridgerator lesson 2.pdf | fridge-compressor-electricals | Introduction; all C/S/R, starting-device and OLP entries; isolation/stored-charge/photo/handling precautions; original resistance diagram; all identification/reconnection stages; relay/PTC comparison; full startup, run and overload explanation. Incorrect universal wiring replaced with model-specific connection logic, without losing component roles. |
| refridgerator lesson 3.pdf | fridge-thermostat-and-defrost | Introduction; five control/defrost components; all four safety topics; original control-flow diagram; thermostat location and contact behavior; timer location and terminal identification; sensor/heater location; heater, bimetal and fuse tests; complete cooling-to-defrost-to-cooling reasoning and backup protection. |
| refridgerator lesson 4.pdf | fridge-cooling-and-start-diagnosis | Introduction; four symptom categories; isolation, forced restart, burning and stored-energy precautions; original diagnostic diagram; all eight source diagnostic steps; complete elimination logic and two diagnostic branches. Refrigerant work and ambiguous diagnoses qualified for competence/model requirements. |
| refridgerator lesson 5.pdf | fridge-noise-water-and-electrical-faults | Introduction; all four symptom categories; shock, wet work, drain damage and earthing precautions; original drainage diagram; all eight diagnosis steps (noise, drain, pan, tube, earth, insulation, leakage, retest); full water/noise/electrical reasoning and cross-lesson process. |

Three original quiz PDFs are preserved as three groups: Lesson 1 (10), Lessons 2–3 combined (10), Lessons 4–5 combined (10). All 30 questions are represented, in source order. No quiz was split into singleton groups. Every group has four options per question. Flattened coverage is exactly the ordered five lessons.

## Diagram inventory and complete label explanations

| Source PNG | Published reference and geometry | Bilingual label coverage and interpretation |
| --- | --- | --- |
| fridge 1.png | /course-assets/fridge-lesson-1.png, 3740 × 4152 | Compressor / কম্প্রেসর; Condenser coil / কনডেনসার কয়েল; Filter Drier / ফিল্টার ড্রায়ার; Capillary Tube / ক্যাপিলারি নল; Evaporator Coil / ইভাপোরেটর কয়েল. Arrows and complete flow order explained; conceptual, not installation drawing. |
| fridge 2.png | /course-assets/fridge-lesson-2.png, 4044 × 3556 | C/Common / কমন, S/Start / স্টার্ট, R/Run / রান; Ω / ওহম; C-S 3 Ω / ৩ ওহম, C-R 1.2 Ω / ১.২ ওহম, S-R 4.2 Ω / ৪.২ ওহম; pair sum. Values explicitly illustrative; lead colours are not mains wiring codes; positions not universal; not a multi-meter/supply connection procedure. |
| fridge 3.png | /course-assets/fridge-lesson-3.png, 6276 × 8636 | Thermostat / কোল্ড কন্ট্রোল; Defrost Timer / ডিফ্রস্ট টাইমার; Cooling Mode, Powers Compressor / শীতলীকরণ শাখা কম্প্রেসরে বিদ্যুৎ দেয়; Defrost Mode, Powers Heater Path / ডিফ্রস্ট শাখা হিটারের পথ সক্রিয় করে; Compressor / মোটর-পাম্প; Bimetal Sensor / তাপমাত্রাচালিত ডিফ্রস্ট সুইচ; Defrost Heater / বরফ গলানোর হিটার; Fuse Link / অতিরিক্ত তাপের ব্যাকআপ সুরক্ষা. Functional diagram, not full neutral/earth/terminal wiring. |
| fridge 4.png | /course-assets/fridge-lesson-4.png, 1408 × 1564 | Symptom reported, No cooling or no start / অভিযোগ লিখুন; Check power supply, Socket cord MCB / সরবরাহের পথ; Check thermostat, Continuity when cold / কোল্ড কন্ট্রোলের কন্টাক্ট; Check relay OLP, Clicking sound test / স্টার্টিং ও সুরক্ষা বর্তনী; Check compressor windings, C-S-R resistance / বিচ্ছিন্ন ওয়াইন্ডিং; Check refrigerant flow, Condenser coil warmth / বিশেষজ্ঞের সিল করা বর্তনী মূল্যায়ন. Explicit correction beside image: cold dial setting with demand differs from an already cold sensor; clicking/warmth are clues, not pass/fail proofs. |
| fridge 5.png | /course-assets/fridge-lesson-5.png, 1408 × 1564 | Evaporator coil, Frost melts during defrost / ইভাপোরেটরে বরফ গলে; Defrost drain hole, Small hole in coil area / সংগ্রহ ড্রেনের ছোট ছিদ্র; Drain tube, Carries water down / নলে পানি নিচে যায়; Drain pan, Sits above compressor / উদাহরণে কম্প্রেসরের ওপর ট্রে; Evaporation, Heat dries the water / তাপ ও বাতাসে পানি বাষ্প হয়. Actual pan position/layout model-specific; no water near electrics permission. |

## Body and diagram correction record

Corrections apply equally in English and Bengali. Technical teaching and safe diagnostic decisions remain complete; unsafe or inaccurate operational claims are replaced, rather than copied and contradicted only in a distant warning.

| Source assertion or instruction | Final correction |
| --- | --- |
| Lesson 1 treats all refrigerant in the loop as gas, expansion output as liquid only, and capillary tube/expansion valve as interchangeable names. | Liquid/vapour states clarified; expansion creates a cold mixture; a capillary and a valve are different devices with a shared pressure-reduction role. |
| Lessons 1–2 describe every compressor as a C-S-R motor with relay/OLP. | Scope explicitly conventional single-phase compressor; inverter drives differ. |
| Lesson 2 terminal identification by triangle position. | Markings and exact model schematic govern; position alone is unreliable. |
| Lesson 2 universal relay across C and S and generic Live-to-OLP/Neutral-to-R wiring. | Removed universal routing. Correct starter/protector/capacitor and exact diagram required; OLP's series-protection role retained. |
| Lesson 2 calls RSIR “Relay Start, Induction Run” and treats RSIR and PTC as exclusive relay categories. | RSIR corrected to resistance-start induction-run motor arrangement; may use relay or PTC. PTC is a device type. Gravity-dependent relay mounting and manufacturer-required assembly mounting distinguished. |
| Lesson 2 unplug then neon/multimeter establishes safety; generic capacitor handling. | Competent all-supply isolation, reconnection control, appropriate two-pole proving dead verified before/after, exact-model stored-energy procedure. No neon proof, direct short, homemade resistor or universal wait. Same prerequisites apply throughout. |
| Lesson 2 numeric winding diagram could be read as standard limits/positions. | 3/1.2/4.2 Ω illustrative only; model values, pair sum and conventional-motor scope; no supply wiring interpretation. |
| Lesson 3 every refrigerator automatically defrosts every 6–8 hours. | Frost-free/model scope; mechanical/electronic/adaptive timing and exact schedule. |
| Lesson 3 dial cold implies contact closed, timer has universally identifiable four connections, bimetal switches around 0°C. | Sensor temperature and cooling demand matter; terminals from model diagram; exact opening/closing thresholds. |
| Lesson 3 bimetal senses whether ice exists; continuity proves heater fine; heater “zero or very high” conclusively fails. | Bimetal senses temperature only; heater resistance compared with model values; continuity cannot exclude insulation leakage; prescribed safety checks required. Fuse cause must be fixed, never bypassed. |
| Lesson 4 power supply confirmed with neon/another device. | Safe external observations and competent supply assessment; no beginner live socket probing and no claim a working lamp proves earthing/safety. |
| Lesson 4 no thermostat continuity means replace; any zero/open winding means replace compressor; shaken relay click proves fault. | Correct conditions and model-specific diagnostic confirmation; low winding resistance may be normal; ordinary ohmmeter cannot exclude shorted turns/insulation faults; internal protector/terminal/contact possibilities; shaking/continuity alone not universal. |
| Lesson 4 burning smell proves winding damage; clicks almost always electrical; refrigerant issues cannot prevent start; running warm almost never electrical. | Burning may be wiring/starter; clicks guide investigation but may reflect supply/restart/pressure conditions; fans/defrost electrical faults may cause poor cooling with running compressor; no categorical exclusion. |
| Lesson 4 touch condenser/partial frost as decisive refrigerant test. | Hot/sharp/exposed-part hazards; temperature/frost are contextual clues only; first check seal, airflow, fans and defrost, then trained sealed-system assessment. |
| Refrigerant guardrails. | Nameplate/manual, specified charge and refrigerant-specific competence; possible flammability and ignition avoidance; no universal pressure/charge; no oxygen/compressed-air pressure tests, venting or improvised charging/brazing/open-flame leak procedure. Source does not supply refrigerant service pressure/charge tables, and none were invented. |
| Lesson 5 “mild” shocks, continuity beep/earth intact and neon/body retest treated as enough. | Stop use/safely isolate first; competent fault AND protection investigation; Class I earth required, Class II differentiated; no ordinary-meter/neon safety certification. Prescribed post-repair tests/records required. |
| Lesson 5 general clamp meter or RCD/ELCB test confirms leakage; working earth proves safety. | Suitable leakage instrument and model-specific test selection; generic clamp may lack sensitivity; RCD testing separate, not proof of appliance insulation/zero leakage. Earth alone cannot compensate for insulation failure or guarantee disconnection. |
| Lesson 5 water/noise paths rarely overlap cooling and pan always above compressor. | Frost/fan/drain overlap permitted; pan location and evaporation layout model-specific. Soft warm-water method qualified by model permission, isolation, water control, no boiling/sharp/forced access. |

## Every question: source key, final key and bilingual parity

Letters retain the supplied A/B/C/D option positions. Parenthesized numbers are backend zero-based indices. “Preserved” means the correct concept and source option order are retained; normalized wording and naturally matched Bengali do not change the assessed concept. Hazardous or absolute distractors are qualified/reworded where necessary to leave one correct choice in the stated conditions.

| Group / question | Source → final | Review / correction and selected meaning in both languages |
| --- | --- | --- |
| Lesson 1 Q1 | B → B (1) | Preserved: compressor / কম্প্রেসর. |
| Lesson 1 Q2 | B → B (1) | Preserved: rear or base / পেছনে বা নিচে. “Commonly” avoids universal location. |
| Lesson 1 Q3 | C → C (2) | Pressure-restriction role clarified / প্রবাহ সীমিত করে চাপ কমানো. |
| Lesson 1 Q4 | C → C (2) | Preserved: evaporator absorbs cabinet heat / ইভাপোরেটর তাপ শোষণ করে. |
| Lesson 1 Q5 | B → B (1) | Preserved: remove moisture/debris / আর্দ্রতা ও কণা সরানো. |
| Lesson 1 Q6 | B → B (1) | Conventional control scope: sense/control compressor / তাপমাত্রা বুঝে কম্প্রেসর নিয়ন্ত্রণ. |
| Lesson 1 Q7 | A → A (0) | Preserved: vapour to liquid / বাষ্প থেকে তরল. |
| Lesson 1 Q8 | B → B (1) | Preserved: lower to higher pressure / কম থেকে বেশি চাপ. |
| Lesson 1 Q9 | C → C (2) | Conventional compressor scope: OLP and starter / OLP ও স্টার্টিং রিলে. |
| Lesson 1 Q10 | B → B (1) | Safety correction: source B “unplug” expanded to competent secure isolation, proving dead and stored-energy control / দক্ষ ব্যক্তির বিচ্ছিন্নকরণ, ভোল্টেজশূন্য যাচাই ও সঞ্চিত শক্তি নিয়ন্ত্রণ. |
| Lessons 2–3 Q1 | C → C (2) | Preserved: C common / C কমন; conventional scope. |
| Lessons 2–3 Q2 | C → C (2) | Preserved: S-R highest / স্টার্ট-রান সর্বোচ্চ; isolated healthy conventional scope, no universal numerical limits. |
| Lessons 2–3 Q3 | B → B (1) | Source disconnect-only generalized to remove/greatly reduce start current for relay/PTC / শুরুর কারেন্ট বন্ধ বা অনেক কমানো. |
| Lessons 2–3 Q4 | B → B (1) | PTC solid-state/no moving contacts / PTC সলিড-স্টেট, চলমান কন্টাক্ট নেই. Removed universal mounting-orientation permission and false RSIR/device dichotomy. |
| Lessons 2–3 Q5 | B → B (1) | Preserved: overcurrent/temperature interruption / অতিরিক্ত কারেন্ট বা তাপে বিচ্ছিন্নকরণ. |
| Lessons 2–3 Q6 | B → B (1) | Source example explicitly scoped: sensing bulb at evaporator's specified point / নির্ধারিত স্থানে ইভাপোরেটরের গায়ে; not universal bulb position. |
| Lessons 2–3 Q7 | B → B (1) | Preserved: compressor cold control vs coil-temperature heater control / কম্প্রেসরের চাহিদা বনাম তাপমাত্রা অনুযায়ী হিটার নিয়ন্ত্রণ. |
| Lessons 2–3 Q8 | A → A (0) | Preserved under illustrated conventional scope: compressor stops/heater path selected, protective conditions added / কম্প্রেসর থামে, সুরক্ষা শর্তে হিটারের পথ বাছাই. |
| Lessons 2–3 Q9 | B → B (1) | Corrected “actually frost present” inference: bimetal closed under specified temperature and safety devices permit / নির্ধারিত তাপমাত্রায় বাইমেটাল বন্ধ ও সুরক্ষার অনুমতি. |
| Lessons 2–3 Q10 | B → B (1) | Preserved: backup overtemperature cutoff / অতিরিক্ত তাপের ব্যাকআপ বিচ্ছিন্নকরণ; one-time nature explicit. |
| Lessons 4–5 Q1 | B → B (1) | Preserved supply/cord/protection first; competent assessment and plug added / আগে সরবরাহ, প্লাগ, কর্ড ও সুরক্ষা যন্ত্র. No live neon test taught. |
| Lessons 4–5 Q2 | C → C (2) | Preserved investigation of starter/OLP/motor / স্টার্টিং যন্ত্র, OLP ও মোটর; supply/restart factors explicit rather than conclusive symptom diagnosis. |
| Lessons 4–5 Q3 | B → B (1) | Source ambiguous because failed seal also causes continuous running. Stem now excludes door/airflow/defrost and asks sealed-system possibility: leak/restriction / লিক বা ক্যাপিলারিতে বাধা. D confirmed-good seal keeps source position without second correct answer. |
| Lessons 4–5 Q4 | B → B (1) | Source open winding means damaged compressor replaced was overconclusive. Confirmed test conditions added; B winding/terminal/internal-protector problem requires confirmation / ওয়াইন্ডিং, টার্মিনাল বা ভেতরের প্রটেক্টরের ত্রুটি আরও যাচাই. No automatic compressor replacement. |
| Lessons 4–5 Q5 | B → B (1) | Preserved: specialist tools/training, now model/refrigerant-specific / বিশেষ যন্ত্র, নির্দিষ্ট প্রশিক্ষণ ও মডেলের পদ্ধতি. |
| Lessons 4–5 Q6 | C → C (2) | Preserved paper-seal check, multiple positions / বিভিন্ন স্থানে কাগজ টেনে সিল তুলনা. |
| Lessons 4–5 Q7 | B → B (1) | Preserved mounts/fan; panels and isolation added / বিচ্ছিন্ন অবস্থায় মাউন্ট, প্যানেল ও ফ্যান. Noise remains a diagnostic possibility. |
| Lessons 4–5 Q8 | B → B (1) | Preserved blocked defrost drain / আটকে থাকা ডিফ্রস্ট ড্রেন; “common fault can cause” avoids universal exclusivity. |
| Lessons 4–5 Q9 | B → B (1) | Source isolation/earth check strengthened: stop use, safe isolation, competent fault AND required-protection assessment / ব্যবহার বন্ধ, নিরাপদ বিচ্ছিন্নকরণ, ত্রুটি ও সুরক্ষা দুটিই পরীক্ষা. |
| Lessons 4–5 Q10 | B → B (1) | Preserved soft tube/baster and warm water / নরম নল বা বাল্ব ও উষ্ণ পানি; model permission, prior safe isolation and protection of electrics added. |

All 30 source answer letters and zero-based indices remain in their original positions after the documented stem/option corrections. Both languages select the same meaning at each index. Every distractor was read for negation, scope and possible second correct answers. Bengali uses technical transliteration where customary and explains English abbreviations/units with Bengali text.

## Safety evidence

Previously verified primary principles in `docs/course-sources.md` were applied: HSE GS38/HSG85 for competent secure isolation, suitable detector and verification; HSE INDG354/electrical FAQ for stored energy and limits of protective devices; Copeland flammable-refrigerant safety for trained personnel, refrigerant identification and ignition risks. These are safety principles, not a claim that UK/European rules are Bangladesh law or a universal model procedure.

Additional official manufacturer checks on 2026-10-25:

- [Secop electrical equipment and motor systems bulletin](https://www.secop.com/fileadmin/user_upload/technical-literature/product-bulletins/basics/electrical_equipment_and_motor_systems_secop_p-t-d-n-f-s-g-series_compressors_08-2021_desn200r102.pdf) and [Secop mounting instructions](https://www.secop.com/fileadmin/user_upload/technical-literature/guidelines/mounting_instructions_for_hermetic_ac_compressors_05-2018_desg620b202.pdf): resistance-start induction-run is a motor arrangement; different starting assemblies/protector locations exist; PTC restart behavior and pressure equalization matter. Their particular timing and wiring examples are not copied as universal service values.
- [Secop model wiring example](https://www.secop.com/wiring-n25): manufacturer-specific starting relay, capacitor, protector, terminal and cover arrangements support requiring the exact compressor wiring information.
- [Copeland oxygen pressure-test prohibition](https://copeland.custhelp.com/app/answers/detail/a_id/4052/~/usage-of-oxygen-or-acetylene-in-high-pressure-testing): oxygen/acetylene can produce violent explosions; no test procedure or pressures reproduced.
- [Copeland flammable-refrigerant guidance](https://www.copeland.com/en-gb/training-support/safety-resource-center/flammable-refrigerants): trained personnel and ignition-source control. No charging, venting or brazing how-to authored.

## Validation and limits

`node scripts/validate-course-content.cjs --draft .local/course-implementation/publication/drafts/fridge.json` passed after the parent imported the assets: 1 course, 5 lessons, 3 quizzes, 30 questions; bilingual structural fields, ordered coverage and all referenced assets checked. Final revalidation is required after any editorial changes.

Editorial inspection covered all sections, options and five legends. Automated validation confirms structure and Bengali presence, not professional translation certification or equipment-specific safety competence. No app/API tests, device checks, DB changes, runtime changes, source changes or commits were performed by this author. Publication and independent integration review remain with the parent publisher.

Parent editorial review follow-up: Condenser location clarified in both languages; the diagnosis legend/correction now precedes the image. No source key indices or group boundaries changed.


---

# AC source and safety audit

Draft `ac.json`: `fundamental-ac`, `AC Mechanic`, schema 2. Five lessons, four quiz groups (10/5/5/10), 30 questions, five supplied diagrams. English and Bengali cover every heading, body block, option, image alternative and diagram legend. All nine AC PDFs are represented through their extracted `source/ac-lesson-*.txt` texts; image identity and dimensions are in `source/inventory.json`. Extracted split-letter kerning was normalized. No source tables were present. No question was omitted or separated from its supplied group.

## PDF section coverage

| Source | Complete corresponding coverage |
| --- | --- |
| ac lesson 1 | `ac-components-and-cycle`: indoor evaporator/blower/filter/PCB/sensors/drain; outdoor compressor/condenser/fan/metering/reversing valve/capacitor; pipes/cable; isolation/charge/height/pipe precautions; compression, condensation, transport, expansion, evaporation, return and temperature control. |
| ac lesson 2 | `ac-compressor-electricals`: C/S/R, run and dual capacitors, contactor, OLP; safe access/replacement ratings; box identification, capacitor/contact/winding/fan checks, reassembly and guarded operation; phase shift and overload reasoning. |
| ac lesson 3 | `ac-pcb-and-sensors`: PCB, room/coil thermistors, IR/display, swing/blower motors; ESD/placement/louver precautions; error codes, remote checks, resistance–temperature comparison, wiring/motor connections; control and freeze protection. |
| ac lesson 4 | `ac-cooling-and-starting-faults`: all five complaint classes; isolation/ice/height/restarts; display/supply, filter/coil, control path, contactor/capacitor, compressor windings, short cycling and refrigerant assessment; indoor/outdoor and starting/running reasoning. |
| ac lesson 5 | `ac-water-noise-leak-and-electrical-faults`: water/noise/leak/electrical symptoms; shock/pipe/earth/isolation precautions; mounting/fans, drain cleaning, level/routing/tray, leak signs/detection, repair before charging, earth/insulation and post-repair tests; priorities and separate fault paths. |
| Four quiz PDFs | All source questions, in source order, remain 1; 2; 3; 4–5 together. Intended correct choices retain source indices, with safety corrections below. |

## Every original diagram and translated legend

Images are unedited. Image 2 and 3 have prominent bilingual model-specific qualification BEFORE the image; image 4's control-check limitation also precedes it.

| Asset | Geometry | Labels explained in English and Bengali |
| --- | --- | --- |
| `/course-assets/ac-lesson-1.png` | 5412 × 4212 | Capillary Tube, Copper Pipe, Outdoor Condenser Coil, Indoor Evaporator Coil, Outdoor Compressor and conceptual cooling-flow arrows. Metering location/line state are model/mode-dependent. |
| `/course-assets/ac-lesson-2.png` | 5412 × 4212 | Contactor; L1/L2 supply and T1/T2 load; Fan; Outdoor Compressor; motor C/R/S; capacitor C/H/F with HERM/FAN expanded. Capacitor common differs from motor common; incomplete protection/earthing and colours are explicitly not installation instructions. |
| `/course-assets/ac-lesson-3.png` | 6276 × 4864 | IR Receiver, Remote Controller, Room/Coil Temperature Sensor, Indoor PCB, Indoor Fan Motor, Swing Motor, Outdoor Contactor; displayed 26 is an example. |
| `/course-assets/ac-lesson-4.png` | 1408 × 1096 | AC not cooling/start; indoor display/power/thermostat/breaker/codes; filter/airflow/vents; CP/call for cooling; capacitor/compressor/hum; refrigerant/coil sensor/fault codes. No live-probing authorization. |
| `/course-assets/ac-lesson-5.png` | 1408 × 1096 | Evaporator cold-surface condensation; Drain tray catching drips; Drain pipe carrying water; wall sleeve indoor-to-outdoor route; outside discharge away from wall. Site/model drainage requirements qualify the example. |

## Body safety and technical corrections

Reference basis: previously verified primary HSE/Daikin/Copeland material in `docs/course-sources.md` and `.local/course-implementation/safety-references`. These are safety principles, not universal service values or Bangladesh legal claims. No pressures, recharge weights or discharge times were invented. Teaching preserves full component/cycle/diagnostic content with unsafe procedures replaced by safe model-specific reasoning.

| Source idea | Final correction |
| --- | --- |
| Remote/main switch or outdoor isolator off is sufficient | Competent identification/isolation of every feed, prevention of restart, proving dead with suitable two-pole detector verified before/after; stored energy controlled separately. |
| Capacitor discharge by screwdriver/direct short or unspecified tool | No shorting or improvised resistor procedure. Competent exact-model procedure, rated equipment and verification, including inverter DC energy. Appearance does not establish safety. |
| Run capacitor universally between compressor C and S | Corrected phase-shift auxiliary circuit explanation; supplied conventional schematic uses R–S. Capacitor C differs from compressor C. Exact model diagram governs. No quiz directly asks this source error, hence no numeric key changes for it. |
| All split compressors use capacitors; contactor/CP is always low voltage | Scoped to applicable conventional single-phase designs. Inverter drives, motor arrangements, control voltage and interconnection vary; unknown control wires may be hazardous. |
| Expansion device simultaneously described outdoors/indoors; two lines always the same pressure/state | Metering location, mode and design govern; original diagram is a conventional cycle concept. |
| PCB always stops/restarts compressor like a thermostat | Conventional cycling distinguished from inverter output modulation; protection/delays are model-specific. |
| Low µF proves replacement; any zero/open winding pair demands immediate compressor replacement | Compare manufacturer tolerance and isolated test conditions; winding interpretation includes type, lead resistance, temperature, overload state and specified insulation checks. No inverter C/S/R test recipe. |
| Manually press contactor or rotate louver gears generically | Only manufacturer-approved isolated inspection; no powered bypass/manual actuation or forced gears. Operational observation follows cover/guard restoration. |
| All thermistors decrease resistance with hand warmth | Manufacturer type and resistance–temperature chart governs; many NTC sensors decrease but no universal chart/value. |
| Beginner powered CP terminal voltage check | Safe settings/code/delay checks then competent model-specific control-path investigation; no live-probing recipe. |
| Touch condenser pipe; cold/barely warm means low charge/recharge | No hot pipe touching; temperature alone cannot diagnose a leak. Airflow/conditions first, trained assessment. |
| Ice/hiss/gradual decline proves leak; other faults only sudden | Investigation clues with airflow/sensor/normal flow-sound overlap; neither timing nor icing uniquely establishes leakage. |
| Every indoor unit needs slight backward tilt | Exact model mounting level and drain fall/routing apply; many units must be level. |
| Generic drain tube/vacuum and hand-spinning fans | Model-approved methods only, isolation/energy control and no force/water near electrics. |
| Tighten flares or add gas if equipped with gauges | Refrigerant-specific training, nameplate/SDS and ignition precautions; approved leak detection, repair and assessment before recovery/charging. No flame, oxygen/compressed-air pressure tests, venting or charging how-to. |
| Earth continuity/neon or casing multimeter retest certifies safety | Competent full protective-earth, insulation, protective-device and functional checks per installation/model. Casual glow/voltage/continuity cannot certify safety; preserve Class II distinctions. Earthing assists required automatic disconnection, not a guarantee any breaker trips. |
| Mild shock: first touch/test earth | Stop use, arrange secure isolation immediately and investigate full electrical safety; do not reproduce a shock. |

## Every source quiz answer: source → final

Same final letter/index selects the same intended meaning in English and Bengali. All four translated options were reviewed for scope and negation. Grammar/kerning was normalized throughout; unsafe distractor concepts remain marked incorrect by the question and course safety teaching, without instructional live-test detail.

| Group/Q | Source → final (zero-based) | Editorial result |
| --- | --- | --- |
| 1/1 | B → B (1) | Evaporator; cooling-mode scope. |
| 1/2 | B → B (1) | Blower circulation retained. |
| 1/3 | B → B (1) | Dirty filter; unsupported absolute frequency softened. |
| 1/4 | B → B (1) | PCB retained. |
| 1/5 | B → B (1) | Outdoor compressor retained. |
| 1/6 | B → B (1) | Condenser heat rejection retained. |
| 1/7 | B → B (1) | Refrigerant line purpose; explicit conventional/metering scope replaces universal pressure/state. |
| 1/8 | B → B (1) | Pressure drop before evaporator; no universal device location. |
| 1/9 | B → B (1) | Heat-pump reversal retained. |
| 1/10 | C → C (2) | Cable; model-specific power/control wording. |
| 2/1 | B → B (1) | Continuous run capacitor; applicable conventional motor/relay scope. |
| 2/2 | C → C (2) | Dual sections retained. |
| 2/3 | B → B (1) | Contactor; universal low-voltage claim removed. |
| 2/4 | B → B (1) | Retained charge; competent model procedure/verification added. |
| 2/5 | C → C (2) | Fan capacitor is a possible clue, not unique diagnosis. |
| 3/1 | B → B (1) | PCB; model control replaces universal CP interface. |
| 3/2 | B → B (1) | Freeze protection retained. |
| 3/3 | B → B (1) | Display codes before dismantling retained. |
| 3/4 | B → B (1) | Resistance/chart retained; isolate/prove dead/control energy added. |
| 3/5 | B → B (1) | Coil protection as one possible cause. |
| 4–5/1 | B → B (1) | Supply/MCB/isolator through safe external and competent checks. |
| 4–5/2 | B → B (1) | Clogged filter; absolute frequency claim softened. |
| 4–5/3 | B → B (1) | Unsafe live CP voltage probing replaced by competent control/interconnection investigation after codes/settings/delays. |
| 4–5/4 | A → A (0) | Capacitor candidate; conventional/isolated check scope. Source distractor order retained. |
| 4–5/5 | B → B (1) | Freeze/overload/refrigerant causes with sensor/airflow clarification. |
| 4–5/6 | B → B (1) | Blocked drain/installation retained; model level/drain requirements replace universal tilt. |
| 4–5/7 | B → B (1) | Ice plus declining cooling is an investigation clue, not proof. |
| 4–5/8 | B → B (1) | Repair leak before appropriate trained charging retained. |
| 4–5/9 | B → B (1) | Immediate isolation retained; stop use and full competent electrical investigation including earth. |
| 4–5/10 | B → B (1) | Mechanical/drain path retained; overlap and electrical priority clarified. |

Final keys: group 1 `[1,1,1,1,1,1,1,1,1,2]`; group 2 `[1,2,1,1,2]`; group 3 `[1,1,1,1,1]`; group 4–5 `[1,1,1,0,1,1,1,1,1,1]`. No source key changed numerically.

Validation run: `node scripts/validate-course-content.cjs --draft .local/course-implementation/publication/drafts/ac.json` passed: 1 course, 5 lessons, 4 quizzes, 30 questions; Bengali fields, coverage and all referenced assets checked. Semantic translation/answer review remains editorial. No app/API/device suites were run by this author.

Parent editorial review follow-up: Bengali capillary explanation corrected from measuring flow to restricting flow/reducing pressure. No source key indices or group boundaries changed.


---

# TV source, duplicate-source adaptation and safety audit

Draft `tv.json`: schema 2, `fundamental-tv`, service `TV Mechanic`. Five logical lessons; four groups of 10 questions; 40 questions; all five supplied images. Complete bilingual headings, prose, lists, image alternatives, legends, questions and all four options. Group coverage is 1; 2; 3; 4–5. Same zero-based answer index selects the same meaning in English and Bengali. No shared catalog, runtime or assets were edited by this author.

## Source coverage and duplicate reconciliation

All nine TV PDFs were read as `source/tv-lesson-*.txt`. Source images and original geometry were inspected from `D:/Kaaj/Pics`; exact identities/dimensions are in `source/inventory.json`. Extracted kerning (especially TV3), stray HTML `</br>` and the repeated TV3 introduction/heading were normalized, without losing distinct instructional content. No source tables were present.

TV lesson 4 and lesson 5 PDFs have different PDF hashes but IDENTICAL extracted lesson prose. Both are titled no power/no display/no backlight; they do not constitute two different original bodies. This is recorded rather than silently pretending a missing lesson was supplied. The authorized adaptation distributes the supported shared content: lesson 4 covers power/control/backlight/protection; lesson 5 covers video/data/T-Con/panel diagnosis, with its distinct supplied image. The combined quiz independently provides explicit sound, input, HDMI-port and physical-damage facts absent from duplicate prose. Those facts are retained as questions and explained in lesson 5 with source-supported safe observation, not invented repair procedures. The image likewise explicitly supplies physical-damage/line/partial-fault categories. No claim of a recovered missing original lesson is made.

| PDF or diagram | Final coverage |
| --- | --- |
| tv lesson 1 | `tv-components-and-flow`: SMPS, mainboard, T-Con, LCD, LED strips, driver, speakers, IR/buttons; isolation/charge/panel/backlight precautions; input power, board power, source/video/data/timing/panel/light/audio flow and symptom reasoning. |
| tv lesson 2 | `tv-smps-electricals`: fuse, bridge, primary capacitor, MOSFET, transformer, secondary diodes/capacitors, standby, optocoupler/feedback; primary/isolation/stored-energy hazards; visual/fuse/rectifier/capacitor/standby/rail/feedback diagnostic reasoning; full conversion/regulation/standby explanation. |
| tv lesson 3 | `tv-display-backlight-and-signal`: input/video processor/LVDS/T-Con/panel drivers/LCD layers/backlight/diffuser/light guide; cable/panel/voltage precautions; all nine source diagnostic steps, safely reframed; complete signal, timing, liquid-crystal/colour and optical path theory. Duplicate introduction removed once. |
| tv lesson 4 and duplicated tv lesson 5: power/control/backlight portions | `tv-power-and-backlight-faults`: no LED, standby-no-start, faint image, cycling; isolation/charge/transformer/restart precautions; external supply/cord, safe internal fuse/rectifier inspection, buttons/remote, attempted startup, flashlight, competent backlight assessment and cycling/overload reasoning. Generic powered probing/disconnection experiment replaced as below. |
| Same duplicate PDFs: video portions, plus lesson 3 shared concepts | `tv-video-panel-audio-and-input-faults`: black/partial picture, input comparison, LVDS/T-Con/processor/panel-driver diagnostic order, safe cable handling and balanced supply/video/light reasoning. |
| TV5 image and combined quiz Q6–10 | Persistent lines/partial faults, physical cracks/ink-like damage; mute/volume then audio/speaker path; HDMI versus AV comparison; affected HDMI port observation; early repair-cost discussion. These explicit supplied facts support the lesson 5 sections; no audio component-repair or panel-rebonding procedure invented. |
| Four TV quiz PDFs | Every source question remains in source order with its intended answer position. No omissions, placeholders or singleton splitting of combined 4–5 group. |

## All original diagrams and translated labels

The parent imports images; the author references their exact public paths and dimensions. The two JPEG originals are normalized to PNG by the parent; no content redraw or semantic image change requested. Every English diagram label receives a readable English/Bengali explanation in surrounding blocks. Potentially misleading diagrams have explicit qualifications, with model/diagnostic limitations before the applicable image.

| Asset | Geometry | Legend and interpretation |
| --- | --- | --- |
| `/course-assets/tv-lesson-1.png` | 6276 × 4864 | Main Power, SMPS Board, Main Board, T-Con Board, Video Data, Backlight Driver, Powers LED Strips, LED Strips. Power and video paths distinguished; missing standby/control/audio/protection detail acknowledged. |
| `/course-assets/tv-lesson-2.png` | 1408 × 768 | SMPS functional map: Mains AC Input (230V), Fuse, Bridge Rectifier, Primary Filter Capacitor, High-Voltage DC (Primary), Switching Transistor/Transformer, PWM Controller IC, Switching Section, Secondary Rectifier Diodes, Secondary Filter Capacitors, Low-Voltage DC (Secondary), +12V DC to Mainboard/T-Con and +24V DC to Backlight Driver. Before-image qualification: conceptual/incomplete circuit, example voltages, exact model controls. No interpretation of drawn lines as service wiring or universal isolation layout. |
| `/course-assets/tv-lesson-3.png` | 1408 × 768 | LCD signal/light schematic: HDMI/AV Input, Video Processor Chip/Main Board, LVDS Cable/Video Signal, T-Con Board/Timing Control, Panel Driver ICs, LCD Panel Pixels/Block-Pass Light, Backlight Driver, LED Backlight Strips, Diffuser Sheet/Spreads Light, Pass Light, Block Light. Functional arrows are not exact physical layer order or wiring. |
| `/course-assets/tv-lesson-4.png` | 2720 × 2160 | Symptom/no power or no picture; standby LED/status; remote/local power response; flashlight/faint image; driver/LED backlight branch; T-Con/LVDS video branch. Before-image qualification: branching hypotheses, negative flashlight result inconclusive. |
| `/course-assets/tv-lesson-5.png` | 2720 × 1200 | T-Con Board/lines or spots; Panel Driver ICs/partial faults; Physical Damage/cracks or spots; LCD Panel Display/visible picture fault. Before-image qualification: multiple causes, no one-to-one replacement rule or panel pressure/bond repair. |

## Body safety and technical correction record

Primary safety reference basis: the HSE, Daikin and other primary sources previously verified in `docs/course-sources.md` and local `.local/course-implementation/safety-references`. These support safe electrical practice, not a TV-specific live service recipe, universal wait or Bangladesh legal claim.

| Source idea | Final safe/accurate treatment |
| --- | --- |
| Unplug or standby-off alone makes internal handling safe | Competent isolation of all supplies, reconnection prevention, suitable absence-of-voltage verification with equipment proved before/after, plus separate stored-energy control. |
| Discharge capacitor with insulated resistor lead/generic proper tool | Remove improvised discharge how-to; exact model procedure, competence, rated equipment and verification. No direct short, homemade resistor or universal waiting time. |
| Isolation transformer protects from shock during live testing | It does not prevent every shock, including across secondary conductors; RCD is supplementary. Neither makes exposed live work safe. No beginner powered internal measurement instructions. |
| Primary dangerous but secondary assumed safe | Explicit primary and backlight hazards; model's barrier/rating/test information governs; no wire/probe/earth/instrument bridging of the barrier. |
| Continuity/diode/ESR checks with unplugging only | Isolation, proof of no voltage, stored-energy control, correct CAT/voltage/function/range/sockets; manual's disconnection/in-circuit limitations. |
| Fuse always protects a surge, replace to diagnose | Fuse responds to its rated overcurrent conditions; never bridge or use arbitrary rating. Open fuse does not identify cause; repair cause before approved replacement. |
| Board rails always 5/12/24 V, primary cap 400 V/backlight 24–60+ V | Illustrations only; actual rails/rating/test conditions are model-specific. No invented targets; hazardous backlight has no universal safe voltage. Diagram numbers translated and qualified. |
| All boards receive power simultaneously | Standby and power-on sequencing distinguished; design-specific enabling and load conditions. |
| Standby LED on clears SMPS; no LED conclusively points to SMPS | LED proves only some standby function; operating rails/load/protection may still fail. No LED also needs external supply/cord/control/indicator assessment. |
| Flashlight faint image proves mainboard/T-Con/panel perfect; negative result proves upstream fault | Faint image supports some video function and illumination investigation. Negative result inconclusive; neither excludes power/control or multiple faults. External test only on intact closed safe-to-operate TV, no pressure. |
| Missing/unstable driver output proves driver, present output proves strip | Driver command/power/protection/load need competent model-specific assessment. LED load faults/protection can remove output; voltage alone not decisive. |
| Basic continuity/forward test works for every strip | Series LED strings require compatible rated test equipment/model procedure; a simple meter may not operate the string. One LED can affect a zone/all according to design. |
| Panel-driver film strips can be reseated like plugs | Many are permanently bonded; no pulling, pressing, taping, heating or generic reseating. Only designated removable cable connectors handled per manual; panel support/assistance required. |
| Each input always has its own processing chip | Functional input decoding retained without universal chip architecture. LVDS also scoped to applicable models. |
| Backlight provides constant light; inverter means any LED driver | Dimming/local dimming noted; LED driver distinguished from older CCFL inverter. Optical layer drawing treated as conceptual. |
| Optocoupler only speeds/slows switching frequency | Feedback regulates switching according to design, including duty cycle/frequency; not one universal control scheme. |
| Disconnect boards one by one and re-energize to isolate cycling | No arbitrary board-disconnection/powered experiment. Exact manufacturer-specified specialist tests only; unloaded/protection behaviour can mislead or damage. Preserve overheating/supply/filtering/downstream-overload reasoning. |
| No picture across inputs means processor; lines mean T-Con; T-Con visually fine means processor | Multiple power/data/panel/illumination causes retained; known-good external source/cable checks first, compatible cable and competent model evidence before replacement. |
| Different-input sound proves a decoding chip fault | Compare source/cable/settings/input path before shared speakers/amplifier; no chip-level conclusion from the comparison alone. |
| Physical damage is always uneconomical | Panel replacement may be expensive; model-specific estimate and early customer communication, no universal economic claim. |

## Every supplied quiz key: source → final

All intended answer positions remain unchanged. Each final index maps to the same correct meaning in English and Bengali; all four choices were translated. Wording was normalized and distractors were adjusted where needed to avoid second valid answers or harmful generic instructions. Specifically, TV3/Q7 source alternatives 'water damage' and 'sunlight' were replaced with harmless clearly unrelated settings: the original 'water damage' could also be a valid cable-failure answer, so retaining it would create ambiguity.

| Group/Q | Source → final (zero-based) | Retained meaning / explicit correction |
| --- | --- | --- |
| 1/1 | C → C (2) | SMPS receives mains first. |
| 1/2 | B → B (1) | Mainboard processes video/audio. |
| 1/3 | B → B (1) | T-Con timing/panel signals. |
| 1/4 | B → B (1) | LCD controls backlight transmission. |
| 1/5 | B → B (1) | LED light source. |
| 1/6 | B → B (1) | Driver supply/current/brightness. |
| 1/7 | B → B (1) | IR to mainboard; other options remain direct wrong destinations. |
| 1/8 | C → C (2) | Complete required-output loss can leave TV dead; avoids claiming partial SMPS faults behave identically. |
| 1/9 | B → B (1) | Faint image suggests backlight path, expanded to supply/control rather than proving a single failed part. |
| 1/10 | B → B (1) | Local buttons/control panel. |
| 2/1 | B → B (1) | Fuse interrupts rated excessive-current conditions; universal surge guarantee removed. |
| 2/2 | A → A (0) | AC to pulsating DC. |
| 2/3 | B → B (1) | Switched energy/secondary/isolation; no un-switched DC transformer implication. |
| 2/4 | B → B (1) | Standby command reception. |
| 2/5 | B → B (1) | Output feedback regulation; option A clarified as not the whole isolation system alone, avoiding ambiguity about optocoupler isolation. |
| 2/6 | B → B (1) | Bridging barrier defeats designed isolation; hazardous procedure not taught. |
| 2/7 | C → C (2) | SMPS/standby an important candidate after external checks, not unique diagnosis. |
| 2/8 | B → B (1) | Suitable capacitance/ESR assessment; isolation/charge verification and specification comparison added. |
| 2/9 | B → B (1) | Feedback optocoupler candidate; several output-instability causes, no visual-primary clearance. |
| 2/10 | B → B (1) | CORRECTED unsafe overconfidence: LED only shows some standby; mainboard/display, operating supply and backlight remain candidates. Source B excluded SMPS; final B explicitly does not. |
| 3/1 | B → B (1) | Video processing/internal format. |
| 3/2 | B → B (1) | Processed video mainboard→T-Con; LVDS-equipped scope. |
| 3/3 | B → B (1) | Driver signals to pixels. |
| 3/4 | B → B (1) | Diffuser/light-guide distribution; applicable-design scope. |
| 3/5 | B → B (1) | LCD modulates transmitted light. |
| 3/6 | B → B (1) | Video path candidates; no faint image is not proof and illumination retained. |
| 3/7 | B → B (1) | Flexing/seating retained; water/sunlight distractors replaced to avoid a second valid cause. |
| 3/8 | B → B (1) | Flashlight suggests some video activity/backlight investigation, no perfect-path proof. |
| 3/9 | B → B (1) | Known-good source/cable/input first. |
| 3/10 | B → B (1) | Missing section/distorted colour; no bonded-film reseating implied. |
| 4–5/1 | B → B (1) | Outlet/cord then internal fuse; explicit safe external vs competent isolated internal boundary. |
| 4–5/2 | B → B (1) | Mainboard command/control candidate, not clearance of operating power or sequencing. |
| 4–5/3 | B → B (1) | Flashlight as useful external clue on intact safe TV, not uniquely decisive test. |
| 4–5/4 | B → B (1) | Video path candidate after no faint image; power/illumination explicitly not excluded. |
| 4–5/5 | B → B (1) | Protection/overheating/downstream fault retained; supply instability included. |
| 4–5/6 | B → B (1) | T-Con/panel-driver path retained with data/panel and confirmation scope. |
| 4–5/7 | B → B (1) | Mute/volume/settings then safe audio/speaker assessment. |
| 4–5/8 | B → B (1) | Input-specific path retained; source/cable/settings added, no decoding-chip certainty. |
| 4–5/9 | B → B (1) | Affected HDMI port damage; external observation only, no forcing tools. |
| 4–5/10 | B → B (1) | Early physical-damage cost/practicality discussion; universal uneconomical assertion softened. |

Final keys: group 1 `[2,1,1,1,1,1,1,2,1,1]`; group 2 `[1,0,1,1,1,1,2,1,1,1]`; groups 3 and 4–5 each `[1,1,1,1,1,1,1,1,1,1]`. Numeric source keys unchanged; materially incorrect answer wording corrected as documented.

Validation run: `node scripts/validate-course-content.cjs --draft .local/course-implementation/publication/drafts/tv.json` PASSED: 1 course, 5 lessons, 4 quizzes, 40 questions; Bengali fields, ordered coverage and all referenced assets checked. Semantic translation/answer review remains editorial. No app/API/device suites were run by this author.

Parent review follow-up: TV lesson2 now explicitly identifies the original drawing's inaccurate series-looking filter-capacitor connection and output-rail routing BEFORE its image, in both languages. It is a stage map only and must never be used to wire/test a power supply. Bengali forward/reverse-bias wording clarified. No key/group changes.
