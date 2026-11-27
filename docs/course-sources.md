# Course sources, publication coverage and safety corrections

Audit date: 2026-10-25. Sources: the [owner-supplied Figma curriculum](https://www.figma.com/design/UOl533rtGPchhgDDwYOn4i?node-id=448-176), then complete ordered exports at `D:/Kaaj/pdf` and original lesson diagrams at `D:/Kaaj/Pics`. The [accepted design](superpowers/specs/2026-10-24-modular-courses-design.md) authorizes Bengali translation, Common Safety derived from safety sections and correction of unsafe advice. The local exports resolve the previous Figma MCP quota blocker.

## Supplied exports and publication coverage

When an existing database uses the bundled archive, the API upgrades a course only if its published revision and private draft both match the original. Earlier publications, qualifying attempts and invoices remain available. If a course already has local edits, use Course Studio to review the lesson objectives, add compatible variants to its draft, set the attempt size and publish the reviewed version. Custom bootstrap files remain under operator control.

The table below counts the original questions. On 2026-11-24 each group gained one bilingual variant per original question. The variants use new scenarios or prompts that test the same lesson objective, with the reviewed answer choices and their translations kept together. The resulting banks contain 30 Common Safety, 50 Electrician, 60 Refrigerator, 60 AC and 80 TV questions. The bundled groups start with five or ten questions per attempt. Course Studio admins can change each group's draw size independently of its bank. The source manifest continues to describe the original supplied materials.

All 35 one-page PDFs were text-extracted and rendered for visual comparison: 21 lesson parts and 14 quiz documents. They provide 19 logical trade lessons and 125 source questions. Electrician lesson 1 has three PDF/image parts within one lesson. All 21 original diagrams were visually inspected, matched in lesson order and packaged locally. Nineteen PNGs are byte-for-byte copies; two TV JPEGs are losslessly encoded as PNG, with identical decoded RGBA pixels. Originals remain untouched. Diagram text is explained in bilingual legends; incorrect or unsafe drawing details have adjacent bilingual corrections, placed before the image where needed.

| Published course | Stable ID | Lessons | Quiz groups | Questions | Diagrams | Explicit quiz boundaries |
| --- | --- | --- | --- | --- | --- | --- |
| Electrician fundamentals | `fundamental-electrician` | 4 | 3 | 25 | 6 | 1; 2–3; 4 |
| Refrigerator fundamentals | `fundamental-fridge` | 5 | 3 | 30 | 5 | 1; 2–3; 4–5 |
| Split AC fundamentals | `fundamental-ac` | 5 | 4 | 30 | 5 | 1; 2; 3; 4–5 |
| TV fundamentals | `fundamental-tv` | 5 | 4 | 40 | 5 | 1; 2; 3; 4–5 |
| Shared Common Safety | `common-safety` | 3 | 3 | 15 | 0 | 1; 2; 3 |
| Total | | 22 | 17 | 140 | 21 | |

Every lesson title/body, list/table, diagram description/legend, quiz stem and choice has English and Bengali fields. All 125 supplied trade questions retain their source order and numeric answer positions; unsafe or ambiguous stems/options are corrected together so the chosen meaning remains valid in both languages. The 15 Common Safety questions were newly authored for the corrected awareness module. A badge is not a professional trade qualification.

The [publication manifest](course-publication-manifest.json) maps every lesson to exact PDF filenames, diagram paths/dimensions and source/packaged image hashes. It preserves combined quiz boundaries and source question counts. The [trade editorial audit](course-trade-audit.md) records section coverage, all question/key decisions, diagram legends and corrections. Full extraction text, PDF renders, source-file hashes and review/test evidence remain in the ignored `.local/course-implementation/publication` workspace.

TV lesson 4 and lesson 5 PDFs repeat diagnosis text. Publication explicitly reconciles them using their different supplied diagrams and combined quiz: lesson 4 focuses on power/start/backlight evidence, lesson 5 on video/panel/input/audio/physical damage. Shared diagnosis and safety prerequisites remain; no missing repair procedure has been invented. See the TV audit for exact coverage.

## Common Safety source record

Saved Figma transcripts and screenshots remain under `.local/course-implementation/figma`. The eight safety-source screenshots and text were inspected directly: Electrician lessons 1–4, AC10, TV15, TV18 and TV19. Common Safety is retained unchanged during trade publication.

| Lesson ID | Quiz ID | Questions | Source sections |
| --- | --- | --- | --- |
| `safe-isolation` | `safe-isolation-check` | 5 | E1–4 power isolation/testing; AC10 isolator; TV15/18/19 disconnecting power |
| `safe-tools-and-earthing` | `safe-tools-and-earthing-check` | 5 | E1 dry conditions, leads, ratings, meter functions and earth; E2–3 safe terminations |
| `appliance-and-worksite-safety` | `appliance-and-worksite-safety-check` | 5 | E4 fan support; AC10 charge, pipes and height; TV15 panels/charge/backlight; TV18/19 live-test limitations |

## Correction record

The following are paraphrases of the source, not endorsements. Corrections apply equally in English and Bengali. No UK or European legal requirement is claimed to be Bangladesh law. References support safety principles; actual work must follow the exact model instructions, local requirements and task-specific competence.

| Source node / original idea (paraphrased) | Published correction | Affected safety checks |
| --- | --- | --- |
| E1 `1144:2372`: improve neon glow by touching a wall; no glow suggests neutral/off; neon or multimeter confirmation | Removed body/ground assistance and beginner live probing. No glow proves nothing about safety. Competent secure isolation of every feed, prevention of reconnection and proving dead at the work point with a suitable two-pole detector/test lamp, verified before/after, preferably with a compatible proving unit. | Isolation Q1–4 |
| E2 `1155:918`: neon tester confirms no current; E3 `1156:920`/E4 `1188:1143`: switch/breaker off; AC10 `1431:698`/TV15 `1512:699`/TV18–19: power-off statements | Switching off, standby or remote alone is insufficient. Identify all feeds, secure isolation and verify; disconnection does not remove stored energy. | Isolation Q1, Q2, Q4; appliance Q1 |
| E1 colour table and neutral near-zero/earth narrative | Colours/labels/expected zero readings do not establish safety. Unknown conductors remain treated as live until correctly isolated and proved dead. Keep required protective earth intact; explicitly recognise Class II equipment. No universal colour-code/legal claim or guaranteed fault-clearing claim is copied. | Isolation Q5; tools Q4 |
| E1 meter advice: fixed range example, resistance on powered circuits framed as fuse damage, generic socket/probing steps | Inspect insulation/guards; check manufacturer's CAT and voltage ratings, function, range and input sockets. Wrong settings/ratings can cause shock, arcing and burns. Resistance/continuity only after isolation, proving dead and stored-energy control. Omit generic live mains measurement steps. | Tools Q1–3 |
| E1 damaged tools/dry environment; E2 bare copper; E3 tightening | Preserve inspection/dry-work principles; stop for damage/wet conditions. Termination requirements come from the manufacturer; no exposed copper outside the terminal, trapped insulation or loose connections. | Tools Q1, Q5 |
| AC10/TV15/TV18–19: discharge capacitors, including an insulated resistor lead; generic wait/discharge implications | Stored charge can remain after unplugging. Exact model service procedure, competent person, suitably rated equipment and verification required. Waiting alone does not prove safety. No screwdriver, direct short or homemade resistor procedure. Fan capacitors included as a related stored-energy hazard. | Appliance Q1 |
| TV18 `1533:718`/TV19 `1534:731`: isolation transformer protects from mains shock during live diagnosis | An isolation transformer does not prevent every shock, including across secondary conductors; RCD protection is supplementary. Neither makes exposed live work safe. No powered internal diagnosis taught. | Appliance Q2 |
| E4 `1188:1143`: universal 15 kg hook and 2.1 m blade height; AC10 outdoor footing | Replace universal thresholds with model-specific structural/load/fixing/clearance instructions and suitable access/platform. Stop for uncertain structure or access. No chair/appliance improvisation. | Appliance Q3 |
| TV15 `1512:699`: fragile LCD panel and high-voltage backlight | Preserve panel support/pressure precautions with model instructions and assistance as needed. Backlight/internal hazards are referred to competent service, not live probing. | Appliance Q4; appliance Q1–2 |
| AC10 `1431:698`: avoid damaging refrigerant pipes | Preserve pipe protection; add nameplate/manual identification, possible flammability, ignition-source avoidance and manufacturer leak procedure. Refer leaks/sealed-circuit work to a technician trained for that refrigerant. No venting/brazing/charging steps. | Appliance Q5 |

## Primary safety references verified

- [HSE GS38](https://www.hse.gov.uk/pubns/priced/gs38.pdf), paragraphs 19–20 and instrument/lead guidance: suitable proving-dead detector/test lamp; verification before/after; wrong multimeter settings and rating hazards.
- [HSE HSG85](https://www.hse.gov.uk/pubns/priced/hsg85.pdf), secure isolation/proving dead, paragraphs 49–55: control reconnection, notices, every supply and appropriate detector/competence.
- [Electrical Safety First Best Practice Guide 2](https://www.electricalsafetyfirst.org.uk/media/btoiv1h5/best_practice-guide-2_issue-4-2.pdf): the PDF at this filename is **Issue 4.3, August 2026** on the audit date. Safe isolation and proving-dead principles; the filename does not identify the current issue accurately.
- [HSE INDG354](https://www.hse.gov.uk/pubns/indg354.pdf), stored-charge risks and isolation-transformer/RCD limitations, especially pages 2 and 8–9.
- [HSE electrical FAQ](https://www.hse.gov.uk/electricity/faq.htm), RCD limitations, competence, isolation of all energy sources and manufacturer procedures.
- [Copeland flammable refrigerant safety](https://www.copeland.com/en-gb/training-support/safety-resource-center/flammable-refrigerants), refrigerant identification/risk, ignition sources and trained personnel. European standards mentioned there are not adopted here as Bangladesh requirements.
- [Daikin model service manual example](https://www.daikinapplied.eu/hubfs/portale-documentale/D_EIMAC00608_16_01EN.pdf), safety instructions: different capacitor/inverter arrangements specify different waiting periods. Its chiller-specific 5/20 minute statements are **not** copied as universal appliance timings. The course requires the exact model procedure and verification.

All references were accessed 2026-10-24. GS38/HSG85/Daikin browser fetches timed out; official PDFs were then downloaded successfully and text inspected locally. No secondary safety sources used. This is editorial safety review, not equipment-specific practical training or a claim of professional accreditation.

## Bilingual correct-answer audit

The same numeric index selects the same correct meaning in both languages. Indices are zero-based. Every other option was checked for matching meaning and no second correct answer in the stated question; distractors do not provide hazardous repair procedures.

| Quiz | Q1 | Q2 | Q3 | Q4 | Q5 |
| --- | --- | --- | --- | --- | --- |
| `safe-isolation-check` | 1: competent isolation / দক্ষ ব্যক্তির বিচ্ছিন্নকরণ | 3: suitable detector / উপযুক্ত ডিটেক্টর | 0: no safety proof / নিরাপত্তার প্রমাণ নয় | 2: secure reconnection control / পুনঃসংযোগের নিয়ন্ত্রণ | 1: treat as live / বিদ্যুৎবাহী ধরে নেওয়া |
| `safe-tools-and-earthing-check` | 2: remove damaged lead / ক্ষতিগ্রস্ত লিড সরানো | 0: all instrument checks / যন্ত্রের সব প্রয়োজনীয় পরীক্ষা | 3: isolated/dead/energy controlled / বিচ্ছিন্ন ও সঞ্চিত শক্তি নিয়ন্ত্রিত | 1: preserve protection / সুরক্ষা অক্ষুণ্ণ রাখা | 2: stop for unsafe conditions / অনিরাপদ অবস্থায় থামা |
| `appliance-and-worksite-safety-check` | 3: exact model procedure / নির্দিষ্ট মডেলের পদ্ধতি | 1: neither makes live work safe / কোনোটিই বিদ্যুৎবাহী অংশে কাজ নিরাপদ করে না | 0: model support/access / মডেল অনুযায়ী অবলম্বন ও প্রবেশের ব্যবস্থা | 2: supported panel/assistance / প্যানেলের অবলম্বন ও সহায়তা | 3: stop and specialist referral / থামা ও বিশেষজ্ঞের কাছে দেওয়া |

The publication validator checks structural Bengali presence and these reviewed answer meanings. Naturalness, negation, scope, safety and all four option translations were also read manually; automated script presence checks are not a professional translation certification. Independent integration/content review and real-device checks are separate from this source audit.
