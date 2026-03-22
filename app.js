/* ============================================================
   HUBERMAN STRENGTH LAB — APP ENGINE
   All state in-memory. No browser storage APIs used.
   ============================================================ */

(function() {
  'use strict';

  // ── STATE ──────────────────────────────────────────────────
  let currentSchedule = 'A';
  let selectedDay = new Date().getDay(); // 0=Sun
  const todayDay = new Date().getDay();
  const workoutLogs = {}; // { exerciseIndex: [ {weight, reps, rpe} ] }
  let restTimerInterval = null;
  let restTimerSeconds = 180;
  let restTimerRemaining = 180;
  let restTimerRunning = false;
  let currentLogExercise = null;
  // Cardio timers
  let cardioTimerInterval = null;
  let cardioTimerTarget = 0;
  let cardioTimerElapsed = 0;
  let cardioTimerRunning = false;
  // HIIT
  let hiitRounds = {};
  // Recovery
  let recoveryRounds = {};

  // ── PROTOCOL DATA ──────────────────────────────────────────

  const DAY_NAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const DAY_SHORT = ['SUN','MON','TUE','WED','THU','FRI','SAT'];

  const PROTOCOL = {
    0: { // Sunday
      type: 'cardio',
      label: 'DAY 1',
      title: 'LONG ENDURANCE',
      subtitle: 'Zone 2 Cardio — 60-75 minutes',
      description: 'Sustained aerobic work at conversational pace. This builds your aerobic base, improves mitochondrial density, and supports cardiovascular health.',
      timerMinutes: 65,
      details: [
        { heading: 'PROTOCOL', items: [
          '60-75 minutes of Zone 2 cardio',
          'Jogging, hiking, cycling, rowing, or swimming',
          'Breathing faster than normal but able to maintain conversation',
          'Emphasize nasal breathing throughout',
          'Optional: weighted vest or backpack for added difficulty'
        ]},
        { heading: 'SCIENCE NOTE', items: [
          'Zone 2 work maximizes fat oxidation and mitochondrial biogenesis',
          'Nasal breathing increases nitric oxide production, improving oxygen delivery',
          'This session supports long-term cardiovascular health and recovery capacity'
        ]}
      ]
    },
    1: { // Monday
      type: 'resistance',
      label: 'DAY 2',
      title: 'LEGS',
      subtitle: 'Quads, Hamstrings, Calves & Tibialis',
      warmup: '10-minute general warm-up: light cycling or walking + dynamic leg stretches (leg swings, bodyweight squats, hip circles).',
      exercisesA: [
        {
          name: 'TIBIALIS RAISES',
          muscle: 'Tibialis',
          position: 'Shortened',
          sets: 3, reps: '6-10', tempo: '2-1-2', rest: '2-4 min',
          form: 'Stand with back against wall, heels ~12 inches from wall, lift toes toward shins.',
          tips: ['Control the eccentric (lowering) phase', 'Keep back flat against wall throughout', 'Pause briefly at top contraction'],
          science: 'Tibialis anterior training prevents shin splints and improves ankle stability. Huberman emphasizes starting with small muscles before compound movements — a principle from kneesovertoesguy (Ben Patrick).'
        },
        {
          name: 'STANDING CALF RAISES',
          muscle: 'Calves',
          position: 'Shortened',
          sets: 3, reps: '6-8', tempo: '2-1-3', rest: '2-4 min',
          form: 'Machine or Smith machine. Full range of motion with a pause at the top.',
          tips: ['Full stretch at bottom, hard squeeze at top', 'Do not bounce — control every inch', 'Slow 3-second eccentric builds more muscle'],
          science: 'Standing calf raises primarily target the gastrocnemius (the larger calf muscle). The shortened position (top squeeze) maximizes peak contraction tension.'
        },
        {
          name: 'LEG CURLS',
          muscle: 'Hamstrings',
          position: 'Shortened',
          sets: 3, reps: '6-8', tempo: '2-1-2', rest: '2-4 min',
          form: 'Lying or seated leg curl machine. Squeeze hard at the top.',
          tips: ['Focus on squeezing hamstrings, not pulling with calves', 'Control the negative — don\'t let the weight drop', 'Adjust pad so it sits just above your heels'],
          science: 'Shortened-position exercises for hamstrings (like leg curls) emphasize the contracted state. Pairing with a lengthened exercise (like glute-ham raises) ensures full muscle development.'
        },
        {
          name: 'GLUTE-HAM RAISES',
          muscle: 'Hamstrings / Glutes',
          position: 'Lengthened',
          sets: 3, reps: '6-8', tempo: '3-0-1', rest: '2-4 min',
          form: 'Control the eccentric (lowering), then explode back up.',
          tips: ['Slow 3-second eccentric is critical for strength', 'Use a band or partner assist if needed', 'Brace core throughout — don\'t hyperextend the lower back'],
          science: 'Lengthened-position exercises create more muscle damage and hypertrophy stimulus. The stretch under load on the hamstrings drives significant adaptation.'
        },
        {
          name: 'LEG EXTENSIONS',
          muscle: 'Quads',
          position: 'Shortened',
          sets: 3, reps: '6-8', tempo: '2-1-3', rest: '2-4 min',
          form: 'Full squeeze at top, controlled 3-second lowering.',
          tips: ['Pause at full extension for peak contraction', 'Don\'t use momentum — isolated quad work', 'Adjust seat so knee joint aligns with machine pivot'],
          science: 'Leg extensions isolate the quadriceps in their shortened position, particularly targeting the rectus femoris and vastus medialis for knee stability.'
        },
        {
          name: 'HACK SQUATS / BACK SQUATS',
          muscle: 'Quads / Glutes',
          position: 'Lengthened',
          sets: 3, reps: '4-8', tempo: '3-1-2', rest: '2-4 min',
          form: 'Go heavy. Deep range of motion. 3-second eccentric.',
          tips: ['Full depth — hip crease below knee if mobility allows', 'Drive through mid-foot, not toes', 'Brace core before each rep — intra-abdominal pressure'],
          science: 'The deep squat is the gold-standard lengthened-position exercise for quads and glutes. Huberman recommends heavy loading here for maximum strength and hypertrophy.'
        }
      ],
      exercisesB: [
        {
          name: 'TIBIALIS RAISES',
          muscle: 'Tibialis',
          position: 'Shortened',
          sets: 3, reps: '10-15', tempo: '2-1-2', rest: '90 sec',
          form: 'Same form as Schedule A — higher reps for endurance.',
          tips: ['Control the eccentric phase', 'Keep back flat against wall', 'Higher reps build muscular endurance'],
          science: 'Higher rep tibialis work builds endurance in this small stabilizer muscle, reducing shin splint risk during cardio sessions throughout the week.'
        },
        {
          name: 'SEATED CALF RAISES',
          muscle: 'Calves (Soleus)',
          position: 'Lengthened',
          sets: 3, reps: '12-15', tempo: '2-1-3', rest: '90 sec',
          form: 'Focus on the deep stretch at the bottom position.',
          tips: ['Pause in the stretched position at the bottom', 'The soleus responds well to higher reps', 'Keep core stable — don\'t lean'],
          science: 'Seated calf raises target the soleus (deeper calf muscle), which is more slow-twitch and responds better to higher reps and time under tension.'
        },
        {
          name: 'LEG CURLS',
          muscle: 'Hamstrings',
          position: 'Shortened',
          sets: 3, reps: '12-15', tempo: '2-1-2', rest: '90 sec',
          form: 'Lighter weight, higher reps. Focus on mind-muscle connection.',
          tips: ['Visualize your hamstrings contracting', 'Squeeze at the top for 1 full second', 'Controlled eccentric — feel every inch'],
          science: 'Mind-muscle connection has been shown to increase muscle activation by up to 20%. Higher rep sets with focus maximize metabolic stress for hypertrophy.'
        },
        {
          name: 'ROMANIAN DEADLIFTS',
          muscle: 'Hamstrings / Glutes',
          position: 'Lengthened',
          sets: 3, reps: '8-12', tempo: '3-0-2', rest: '90 sec',
          form: 'Hinge at hips, slight knee bend. Feel the stretch in hamstrings.',
          tips: ['Push hips back like closing a car door with your butt', 'Bar stays close to legs throughout', 'Slight knee bend — this is NOT a stiff-leg deadlift'],
          science: 'RDLs load the hamstrings in their lengthened position under significant tension. This eccentric-emphasis movement drives rapid strength gains and injury resilience.'
        },
        {
          name: 'LEG EXTENSIONS',
          muscle: 'Quads',
          position: 'Shortened',
          sets: 3, reps: '12-15', tempo: '2-1-2', rest: '90 sec',
          form: 'Lighter weight, focus on mind-muscle connection.',
          tips: ['Squeeze quads hard at the top', 'Feel the muscle working — not just moving weight', 'Controlled through full range'],
          science: 'Higher rep leg extensions with deliberate mind-muscle connection maximize metabolic stress and pump, key hypertrophy drivers in the 12-15 rep range.'
        },
        {
          name: 'HACK SQUATS',
          muscle: 'Quads / Glutes',
          position: 'Lengthened',
          sets: 3, reps: '10-12', tempo: '3-1-2', rest: '90 sec',
          form: 'Moderate weight, deep range of motion.',
          tips: ['Full depth with controlled tempo', 'Moderate weight allows better form and ROM', 'Pause at the bottom for 1 second'],
          science: 'Moderate-weight deep squats with controlled tempo maximize time under tension — a primary driver of hypertrophy in the 10-12 rep range.'
        }
      ]
    },
    2: { // Tuesday
      type: 'recovery',
      label: 'DAY 3',
      title: 'RECOVERY',
      subtitle: 'Deliberate Heat & Cold Exposure',
      description: 'Active recovery using thermal contrast therapy. This protocol enhances growth hormone release, reduces inflammation, and accelerates recovery between resistance training sessions.',
      protocol: [
        { phase: 'HOT', duration: '20 minutes', detail: 'Sauna at 176-210°F (80-100°C) or hot bath/shower' },
        { phase: 'COLD', duration: '5 minutes', detail: 'Cold shower, cold plunge, or ice bath (45-55°F / 7-13°C)' }
      ],
      rounds: '3-5',
      notes: [
        'End on cold for alertness, end on heat for relaxation',
        'Stay hydrated — drink water between rounds',
        'Can be done as sauna → cold → sauna → cold pattern',
        'If no sauna available: hot shower/bath works',
        'Growth hormone can increase up to 16x with deliberate heat exposure'
      ]
    },
    3: { // Wednesday
      type: 'resistance',
      label: 'DAY 4',
      title: 'TORSO (PUSH/PULL) & NECK',
      subtitle: 'Chest, Shoulders, Back & Neck',
      warmup: '10-minute warm-up including shoulder mobility: band pull-aparts, arm circles, light overhead press, cat-cow, thoracic rotations.',
      exercisesA: [
        {
          name: 'OVERHEAD SHOULDER PRESS',
          muscle: 'Shoulders',
          position: 'Compound',
          sets: 3, reps: '4-8', tempo: '2-1-2', rest: '2-4 min',
          form: 'Barbell or dumbbell. Engage core, press straight overhead. Avoid excessive back arch.',
          tips: ['Brace core like you\'re about to get punched', 'Press bar in a slight arc — ends directly overhead', 'Avoid excessive lumbar extension'],
          science: 'The overhead press is the foundational shoulder movement. Starting the workout with it ensures maximum neural drive for this technically demanding lift.'
        },
        {
          name: 'RING DIPS / WEIGHTED DIPS',
          muscle: 'Chest / Shoulders',
          position: 'Shortened',
          sets: 3, reps: '6-8', tempo: '3-0-1', rest: '2-4 min',
          form: 'Full depth, lean slightly forward for chest emphasis. Full lockout.',
          tips: ['Lean forward ~30° for more chest activation', 'Full depth — upper arm parallel to floor', 'Explosive concentric, slow eccentric'],
          science: 'Dips are a shortened-position push movement that loads the chest and anterior deltoids through a large range of motion with heavy loading potential.'
        },
        {
          name: 'INCLINE BENCH PRESS',
          muscle: 'Upper Chest',
          position: 'Lengthened',
          sets: 3, reps: '6-8', tempo: '3-1-2', rest: '2-4 min',
          form: 'Dumbbell or barbell. Full stretch at the bottom.',
          tips: ['30-45° incline angle optimal for upper chest', 'Touch chest at bottom — full stretch', 'Squeeze shoulder blades into bench'],
          science: 'Incline pressing targets the clavicular head of the pectoralis major in its lengthened position. The stretch under load here maximizes hypertrophy stimulus.'
        },
        {
          name: 'CABLE CROSSOVER / CHEST FLY',
          muscle: 'Chest',
          position: 'Shortened',
          sets: 3, reps: '6-8', tempo: '2-1-2', rest: '2-4 min',
          form: 'Squeeze at the center. Focus on chest contraction.',
          tips: ['Bring hands past midline for full contraction', 'Slight bend in elbows — don\'t straighten arms fully', 'Control the stretch on the way back'],
          science: 'Flyes isolate the pectoralis in its shortened (contracted) position. Cable provides constant tension throughout the range of motion, unlike dumbbells.'
        },
        {
          name: 'CHIN-UPS / PULL-UPS',
          muscle: 'Back / Biceps',
          position: 'Lengthened',
          sets: 3, reps: '6-8', tempo: '2-1-3', rest: '2-4 min',
          form: 'Full dead hang to chin over bar. Weighted if possible.',
          tips: ['Start from full dead hang — no partial reps', 'Initiate pull by depressing shoulder blades', '3-second negative builds massive back strength'],
          science: 'Chin-ups/pull-ups load the lats in their lengthened position at the bottom. The dead hang stretch under load is one of the best stimuli for lat hypertrophy.'
        },
        {
          name: 'SEATED CABLE ROW / BENT-OVER ROW',
          muscle: 'Back',
          position: 'Shortened',
          sets: 3, reps: '6-8', tempo: '2-1-2', rest: '2-4 min',
          form: 'Squeeze shoulder blades together at peak contraction.',
          tips: ['Drive elbows back — not just pulling with arms', 'Pause at full contraction — squeeze scapulae', 'Slight lean back is OK, excessive lean is cheating'],
          science: 'Rowing movements target the mid-back (rhomboids, mid-traps) in their shortened position. Paired with vertical pulling, this ensures complete back development.'
        },
        {
          name: 'NECK RAISES (LATERAL + PRONE)',
          muscle: 'Neck',
          position: 'All Angles',
          sets: 2, reps: '15-20', tempo: '2-1-2', rest: '60 sec',
          form: 'Plate-loaded lateral and prone neck raises. Light weight, high reps.',
          tips: ['Start very light — neck muscles are delicate', 'Controlled through entire range', 'Both lateral (side) and prone (face down) positions'],
          science: 'Huberman specifically includes neck training for posture, injury prevention, and overall structural balance. Most people neglect this critical muscle group.'
        }
      ],
      exercisesB: [
        {
          name: 'LANDMINE PRESS',
          muscle: 'Shoulders / Chest',
          position: 'Compound',
          sets: 3, reps: '10-12', tempo: '2-1-2', rest: '90 sec',
          form: 'Single or double arm. Press at an angle. Easier on shoulders than strict overhead.',
          tips: ['Great shoulder-friendly pressing alternative', 'Engage core throughout', 'Control the arc of the press'],
          science: 'The landmine press angle reduces shoulder impingement risk while still loading the deltoids and upper chest effectively.'
        },
        {
          name: 'SEATED PEC DECK FLY',
          muscle: 'Chest',
          position: 'Shortened',
          sets: 3, reps: '12-15', tempo: '2-1-2', rest: '90 sec',
          form: 'Squeeze at the center. Full controlled stretch.',
          tips: ['Maintain slight elbow bend throughout', 'Squeeze hard at full contraction', 'Controlled stretch — don\'t let arms fly back'],
          science: 'The pec deck provides consistent tension in the shortened position, maximizing the pump and metabolic stress for chest hypertrophy.'
        },
        {
          name: 'CLOSE-GRIP LAT PULLDOWN',
          muscle: 'Back / Lats',
          position: 'Lengthened',
          sets: 3, reps: '12-15', tempo: '2-1-2', rest: '90 sec',
          form: 'Close neutral grip. Full stretch at top, squeeze at bottom.',
          tips: ['Lean back slightly for better lat engagement', 'Pull to upper chest, not behind neck', 'Full stretch at the top — let lats lengthen'],
          science: 'Close-grip pulldowns emphasize the lower lats and provide a great stretch-to-contraction ratio for hypertrophy.'
        },
        {
          name: 'BENT-OVER ROW',
          muscle: 'Back',
          position: 'Shortened',
          sets: 3, reps: '8-12', tempo: '2-1-2', rest: '90 sec',
          form: 'Hinge at hips, squeeze shoulder blades at top.',
          tips: ['45-degree torso angle', 'Drive elbows toward ceiling', 'Brace core — protect lower back'],
          science: 'Bent-over rows are a horizontal pull that develops mid-back thickness. The free-weight nature also challenges core stability.'
        },
        {
          name: 'SIDE LATERAL RAISES',
          muscle: 'Side Delts',
          position: 'Shortened',
          sets: 3, reps: '10-12', tempo: '2-1-2', rest: '90 sec',
          form: 'Raise to shoulder height. Control the descent.',
          tips: ['Lead with elbows, not hands', 'Slight forward lean reduces impingement', 'Don\'t swing — control every rep'],
          science: 'Lateral raises isolate the medial deltoid, which is the key muscle for shoulder width and the V-taper aesthetic.'
        },
        {
          name: 'FACE PULLS',
          muscle: 'Rear Delts / Rotator Cuff',
          position: 'Shortened',
          sets: 3, reps: '10-12', tempo: '2-1-2', rest: '90 sec',
          form: 'Pull rope to face, spread apart at end. Squeeze rear delts.',
          tips: ['External rotation at the end of each rep', 'Keep elbows high', 'Think about pulling to your ears'],
          science: 'Face pulls are essential for shoulder health and posture. They train the rear deltoids and external rotators, counteracting all the pressing movements.'
        },
        {
          name: 'NECK EXERCISES',
          muscle: 'Neck',
          position: 'All Angles',
          sets: 2, reps: '15-20', tempo: '2-1-2', rest: '60 sec',
          form: 'Light plate-loaded raises. Both lateral and prone positions.',
          tips: ['Light weight, high control', 'Both directions for balanced development', 'Never jerk or use momentum'],
          science: 'Consistent neck training improves posture and reduces injury risk, especially important for those who spend hours at a desk.'
        }
      ]
    },
    4: { // Thursday
      type: 'cardio',
      label: 'DAY 5',
      title: 'MODERATE CARDIO',
      subtitle: '35 Minutes at 75-80% Max Effort',
      description: 'Higher-intensity steady-state cardio. This bridges the gap between Zone 2 and HIIT, building your lactate threshold and cardiovascular power.',
      timerMinutes: 35,
      details: [
        { heading: 'PROTOCOL', items: [
          '35 minutes at 75-80% max heart rate',
          'Running, rowing, cycling, jump rope, or stair climbing',
          'Should NOT be able to hold a conversation easily',
          'Maintain steady effort throughout — no intervals',
          'This is "comfortably uncomfortable" intensity'
        ]},
        { heading: 'INTENSITY GUIDE', items: [
          'Heart rate zone: 75-80% of max (roughly 220 minus age × 0.75-0.80)',
          'Breathing: labored but not gasping',
          'Rate of perceived exertion: 6-7 out of 10',
          'If you can talk in full sentences, push harder'
        ]},
        { heading: 'SCIENCE NOTE', items: [
          'This intensity builds your lactate threshold — the point where lactate accumulates faster than it clears',
          'Improving lactate threshold translates directly to better performance in all physical activities',
          'This session complements Sunday\'s Zone 2 work and Friday\'s HIIT'
        ]}
      ]
    },
    5: { // Friday
      type: 'hiit',
      label: 'DAY 6',
      title: 'HIIT / SPRINT TRAINING',
      subtitle: 'High-Intensity Interval Training',
      description: 'All-out effort intervals that maximize VO2 max, growth hormone release, and metabolic conditioning. This also indirectly trains legs (quads, calves, hamstrings).',
      rounds: 8,
      details: [
        { heading: 'TABATA PROTOCOL (PRIMARY)', items: [
          '20-second ALL-OUT sprint',
          '10-second complete rest',
          '8-12 rounds total',
          'Assault bike, sprints, or rowing machine',
          'Should feel like 9-10/10 effort during work intervals'
        ]},
        { heading: 'PYRAMID ALTERNATIVE', items: [
          '60-second sprint / 60-second rest',
          '50-second sprint / 50-second rest',
          '40-second sprint / 40-second rest',
          'Continue down to 10-second sprint / 10-second rest',
          'Then pyramid back up if energy allows'
        ]},
        { heading: 'SCIENCE NOTE', items: [
          'HIIT dramatically improves VO2 max in less time than steady-state cardio',
          'Post-exercise oxygen consumption (EPOC) keeps metabolism elevated for hours',
          'Sprint training also indirectly loads legs, serving as supplementary leg work',
          'Tabata protocol was shown to improve both aerobic and anaerobic capacity simultaneously'
        ]}
      ]
    },
    6: { // Saturday
      type: 'resistance',
      label: 'DAY 7',
      title: 'ARMS, NECK & CALVES',
      subtitle: 'Biceps, Triceps, Forearms, Neck & Calves',
      warmup: '10-minute warm-up: light band work for biceps and triceps, wrist circles, shoulder rotations.',
      exercisesA: [
        {
          name: 'WEIGHTED BAR DIPS',
          muscle: 'Triceps',
          position: 'Shortened',
          sets: 3, reps: '6-8', tempo: '2-1-2', rest: '2-4 min',
          form: 'Keep torso upright for triceps emphasis. Full lockout at top.',
          tips: ['Stay upright — leaning forward shifts to chest', 'Full lockout squeezes the triceps', 'Add weight with a dip belt or dumbbell between legs'],
          science: 'Upright dips emphasize the triceps long and lateral heads in their shortened position. Full lockout at top maximizes triceps peak contraction.'
        },
        {
          name: 'CLOSE-GRIP BENCH PRESS',
          muscle: 'Triceps',
          position: 'Lengthened',
          sets: 3, reps: '6-8', tempo: '3-1-2', rest: '2-4 min',
          form: 'Hands shoulder-width apart. Lengthened position for triceps.',
          tips: ['Hands at shoulder width — not too close', 'Elbows stay tucked at ~45 degrees', 'Slow 3-second eccentric for maximum stretch'],
          science: 'Close-grip bench loads the triceps in their lengthened position, particularly targeting the long head. The stretch under load drives hypertrophy.'
        },
        {
          name: 'WEIGHTED CHIN-UPS',
          muscle: 'Biceps',
          position: 'Shortened',
          sets: 3, reps: '6-8', tempo: '2-1-3', rest: '2-4 min',
          form: 'Supinated (underhand) grip. Focus on bicep contraction at top.',
          tips: ['Supinated grip maximizes bicep involvement', 'Pull chin over bar — full range', '3-second negative is where the growth happens'],
          science: 'Chin-ups are a compound movement that heavily loads the biceps in their shortened position while also training the back. The added weight drives strength gains.'
        },
        {
          name: 'INCLINE DUMBBELL CURLS',
          muscle: 'Biceps',
          position: 'Lengthened',
          sets: 3, reps: '6-8', tempo: '3-0-2', rest: '2-4 min',
          form: 'Set bench to 45-60 degrees. Arms hang behind torso for maximum stretch.',
          tips: ['Let arms hang fully — don\'t start with elbows forward', 'Supinate wrists as you curl', 'The stretch at the bottom is the key stimulus'],
          science: 'Incline curls place the biceps in a fully lengthened position due to the arm being behind the torso. This extreme stretch under load is one of the most potent hypertrophy stimuli.'
        },
        {
          name: 'WRIST CURLS',
          muscle: 'Forearms',
          position: 'Shortened',
          sets: 3, reps: '8-12', tempo: '2-1-2', rest: '90 sec',
          form: 'Rest forearms on thighs. Curl wrists up.',
          tips: ['Let the bar roll to fingertips, then curl back up', 'Both palms-up and palms-down variations', 'Forearm strength supports all pulling movements'],
          science: 'Grip and forearm strength directly impacts performance in every pulling exercise. Dedicated forearm work ensures grip doesn\'t become a limiting factor.'
        },
        {
          name: 'STANDING CALF RAISES',
          muscle: 'Calves',
          position: 'Shortened',
          sets: 3, reps: '6-8', tempo: '2-1-3', rest: '2-4 min',
          form: 'Full range of motion, heavy. 3-second eccentric.',
          tips: ['Full stretch at bottom, hard squeeze at top', 'Heavy weight — calves respond to load', 'Slow eccentric builds both strength and size'],
          science: 'Calves appear twice in the weekly program because they are notoriously stubborn muscles that require high frequency and volume to grow.'
        },
        {
          name: 'NECK RAISES (LATERAL + PRONE)',
          muscle: 'Neck',
          position: 'All Angles',
          sets: 2, reps: '15-20', tempo: '2-1-2', rest: '60 sec',
          form: 'Plate-loaded raises. Both lateral (side) and prone (face down).',
          tips: ['Start light — neck muscles are sensitive', 'Full range of motion, controlled tempo', 'Both directions for balanced development'],
          science: 'Neck training appears on multiple days in the protocol because it\'s a commonly neglected area critical for posture, injury prevention, and overall structural balance.'
        }
      ],
      exercisesB: [
        {
          name: 'OVERHEAD TRICEPS EXTENSION',
          muscle: 'Triceps',
          position: 'Lengthened',
          sets: 3, reps: '10-12', tempo: '2-1-2', rest: '90 sec',
          form: 'Cable or dumbbell overhead. Full stretch at bottom.',
          tips: ['Keep elbows pointed toward ceiling', 'Full stretch at the bottom is key', 'Don\'t flare elbows out wide'],
          science: 'Overhead triceps extensions emphasize the long head in its lengthened position. This is the largest triceps head and most important for arm size.'
        },
        {
          name: 'TRICEPS KICKBACKS',
          muscle: 'Triceps',
          position: 'Shortened',
          sets: 3, reps: '12-15', tempo: '2-1-2', rest: '90 sec',
          form: 'Hinge forward, extend arm fully behind you.',
          tips: ['Keep upper arm parallel to floor throughout', 'Full lockout — squeeze at peak contraction', 'Light weight, perfect form'],
          science: 'Kickbacks target the triceps in their shortened position. Despite being a "light" exercise, EMG studies show very high triceps activation when done correctly.'
        },
        {
          name: 'INCLINE DUMBBELL CURLS',
          muscle: 'Biceps',
          position: 'Lengthened',
          sets: 3, reps: '10-12', tempo: '2-1-2', rest: '90 sec',
          form: 'Set bench to 45-60 degrees. Feel the stretch.',
          tips: ['Arms hang behind body for max stretch', 'Controlled throughout — no swinging', 'Supinate at the top for peak contraction'],
          science: 'Even in the hypertrophy schedule, incline curls remain because the lengthened-position stimulus they provide is irreplaceable for complete biceps development.'
        },
        {
          name: 'HAMMER CURLS',
          muscle: 'Biceps / Brachialis',
          position: 'Shortened',
          sets: 3, reps: '10-12', tempo: '2-1-2', rest: '90 sec',
          form: 'Neutral grip (palms facing each other). Curl to shoulder.',
          tips: ['Neutral grip targets brachialis and brachioradialis', 'Don\'t let elbows drift forward', 'Can alternate arms or curl simultaneously'],
          science: 'Hammer curls target the brachialis (under the biceps), which when developed, pushes the biceps up and adds significant arm thickness.'
        },
        {
          name: 'WRIST CURLS',
          muscle: 'Forearms',
          position: 'Shortened',
          sets: 3, reps: '10-15', tempo: '2-1-2', rest: '60 sec',
          form: 'Higher reps for forearm endurance and pump.',
          tips: ['Both directions — palms up and palms down', 'Let the bar roll to fingertips', 'Forearm pump should be intense'],
          science: 'Higher rep forearm work builds muscular endurance in the grip, which transfers to better performance in all pulling and gripping movements.'
        },
        {
          name: 'STANDING CALF RAISES',
          muscle: 'Calves',
          position: 'Shortened',
          sets: 3, reps: '12-15', tempo: '2-1-3', rest: '90 sec',
          form: 'Moderate weight, higher reps. Full range of motion.',
          tips: ['Full stretch at bottom, squeeze at top', 'Higher reps for metabolic stress', '3-second eccentric maintains tension'],
          science: 'Calves are trained with higher reps in Schedule B to provide a different stimulus. The combination of strength (Schedule A) and hypertrophy (Schedule B) drives complete development.'
        },
        {
          name: 'NECK EXERCISES',
          muscle: 'Neck',
          position: 'All Angles',
          sets: 2, reps: '15-20', tempo: '2-1-2', rest: '60 sec',
          form: 'Plate-loaded lateral and prone raises.',
          tips: ['Light weight, high control', 'Full range through both directions', 'Consistency is key for neck development'],
          science: 'Regular neck training improves head posture (reducing forward head carriage), strengthens the cervical spine, and contributes to an overall more balanced physique.'
        }
      ]
    }
  };

  // ── HELPERS ────────────────────────────────────────────────

  function formatDate(date) {
    const opts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    return date.toLocaleDateString('en-US', opts);
  }

  function formatTime(totalSeconds) {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function getExercises(dayData) {
    if (!dayData || dayData.type !== 'resistance') return [];
    return currentSchedule === 'A' ? dayData.exercisesA : dayData.exercisesB;
  }

  function getLogsForExercise(idx) {
    const key = selectedDay + '_' + currentSchedule + '_' + idx;
    if (!workoutLogs[key]) workoutLogs[key] = [];
    return workoutLogs[key];
  }

  function addLogForExercise(idx, weight, reps, rpe) {
    const key = selectedDay + '_' + currentSchedule + '_' + idx;
    if (!workoutLogs[key]) workoutLogs[key] = [];
    workoutLogs[key].push({ weight, reps, rpe });
  }

  function hasAnyLogs() {
    for (const key in workoutLogs) {
      if (key.startsWith(todayDay + '_') && workoutLogs[key].length > 0) return true;
    }
    return false;
  }

  // ── RENDERING ──────────────────────────────────────────────

  function render() {
    renderDate();
    renderDaySelector();
    renderWorkout();
  }

  function renderDate() {
    document.getElementById('currentDate').textContent = formatDate(new Date());
  }

  function renderDaySelector() {
    const buttons = document.querySelectorAll('.day-btn');
    buttons.forEach(btn => {
      const d = parseInt(btn.dataset.day);
      btn.classList.remove('today', 'selected', 'has-logs');
      if (d === todayDay) btn.classList.add('today');
      if (d === selectedDay) btn.classList.add('selected');
      // Check for logs
      for (const key in workoutLogs) {
        if (key.startsWith(d + '_') && workoutLogs[key].length > 0) {
          btn.classList.add('has-logs');
          break;
        }
      }
    });
  }

  function renderWorkout() {
    const main = document.getElementById('mainContent');
    const dayData = PROTOCOL[selectedDay];
    const isToday = selectedDay === todayDay;

    let html = '';

    // Viewing different day indicator
    if (!isToday) {
      html += '<div class="viewing-label" onclick="window._app.goToToday()"><span class="back-arrow">←</span> PREVIEWING ' + DAY_SHORT[selectedDay] + ' — TAP TO RETURN TO TODAY</div>';
    }

    // Day Header
    html += '<div class="day-header">';
    html += '<div class="day-number">' + dayData.label + '</div>';
    html += '<div class="day-title">' + DAY_NAMES[selectedDay].toUpperCase() + ' — ' + dayData.title + '</div>';
    html += '<div class="day-subtitle">' + dayData.subtitle + '</div>';

    if (dayData.type === 'resistance') {
      html += '<div class="schedule-badge">';
      html += '<span>SCHEDULE ' + currentSchedule + '</span>';
      html += '<span>•</span>';
      html += '<span>' + (currentSchedule === 'A' ? 'STRENGTH: 3-4 sets × 4-8 reps, 2-4 min rest' : 'HYPERTROPHY: 2-3 sets × 8-15 reps, 90 sec rest') + '</span>';
      html += '</div>';
    }
    html += '</div>';

    // Render based on type
    switch (dayData.type) {
      case 'resistance':
        html += renderResistanceDay(dayData, isToday);
        break;
      case 'cardio':
        html += renderCardioDay(dayData);
        break;
      case 'recovery':
        html += renderRecoveryDay(dayData);
        break;
      case 'hiit':
        html += renderHIITDay(dayData);
        break;
    }

    // Week Overview
    html += renderWeekOverview();

    main.innerHTML = html;
    attachWorkoutListeners(dayData, isToday);
  }

  // ── RESISTANCE DAY ─────────────────────────────────────────

  function renderResistanceDay(dayData, isToday) {
    let html = '';

    // Warm-up card
    html += '<div class="warmup-card">';
    html += '<div class="warmup-label">⚡ WARM-UP</div>';
    html += '<p>' + dayData.warmup + '</p>';
    html += '</div>';

    const exercises = getExercises(dayData);
    exercises.forEach((ex, idx) => {
      const logs = getLogsForExercise(idx);
      const progress = logs.length;
      const target = ex.sets;
      const isComplete = progress >= target;
      const pct = Math.min(progress / target, 1);
      const circumference = 2 * Math.PI * 17;
      const offset = circumference - (pct * circumference);
      const delay = (idx + 1) * 0.08;

      html += '<div class="exercise-card' + (isComplete ? ' completed-card' : '') + '" style="animation-delay:' + delay + 's">';

      // Header
      html += '<div class="exercise-card-header">';
      html += '<div class="exercise-info">';
      html += '<div class="exercise-name">' + ex.name + '</div>';
      html += '<div class="exercise-meta">';
      html += '<span class="muscle-badge">' + ex.muscle + '</span>';
      html += '<span class="position-badge">' + ex.position + '</span>';
      html += '</div></div>';

      // Progress ring
      html += '<div class="exercise-progress">';
      html += '<svg class="progress-ring" viewBox="0 0 44 44">';
      html += '<circle class="progress-ring-bg" cx="22" cy="22" r="17"/>';
      html += '<circle class="progress-ring-fill' + (isComplete ? ' complete' : '') + '" cx="22" cy="22" r="17" stroke-dasharray="' + circumference + '" stroke-dashoffset="' + offset + '"/>';
      html += '<text class="progress-text" x="22" y="22">' + progress + '/' + target + '</text>';
      html += '</svg></div>';
      html += '</div>';

      // Prescription
      html += '<div class="exercise-prescription">';
      html += '<div class="rx-item"><span class="rx-label">SETS</span><span class="rx-value">' + ex.sets + '</span></div>';
      html += '<div class="rx-item"><span class="rx-label">REPS</span><span class="rx-value">' + ex.reps + '</span></div>';
      html += '<div class="rx-item"><span class="rx-label">TEMPO</span>';
      const tempoParts = ex.tempo.split('-');
      html += '<div class="tempo-display">';
      html += '<span class="tempo-num">' + tempoParts[0] + '</span><span class="tempo-sep">-</span>';
      html += '<span class="tempo-num">' + tempoParts[1] + '</span><span class="tempo-sep">-</span>';
      html += '<span class="tempo-num">' + tempoParts[2] + '</span>';
      html += '</div>';
      html += '<div class="tempo-tooltip"><span>Ecc</span><span>Pause</span><span>Con</span></div>';
      html += '</div>';
      html += '<div class="rx-item"><span class="rx-label">REST</span><span class="rx-value">' + ex.rest + '</span></div>';
      html += '</div>';

      // Logged sets
      if (logs.length > 0) {
        html += '<div class="logged-sets">';
        logs.forEach((log, si) => {
          html += '<span class="set-pill"><span class="set-num">S' + (si + 1) + '</span> ' + log.weight + 'lb × ' + log.reps + ' @ RPE ' + log.rpe + '</span>';
        });
        html += '</div>';
      }

      // Actions
      if (isToday) {
        html += '<div class="exercise-actions">';
        html += '<button class="btn-log-set' + (isComplete ? ' done' : '') + '" data-exercise="' + idx + '">' + (isComplete ? '✓ COMPLETE' : 'LOG SET') + '</button>';
        html += '<button class="btn-rest-timer" onclick="window._app.openRestTimer()">';
        html += '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';
        html += '</button>';
        html += '</div>';
      }

      // Form Guide
      html += '<button class="form-guide-toggle" data-toggle="form-' + idx + '">';
      html += '<span>FORM GUIDE</span>';
      html += '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>';
      html += '</button>';
      html += '<div class="form-guide-content" id="form-' + idx + '">';
      html += '<div class="form-guide-inner">';
      html += '<p>' + ex.form + '</p>';
      html += '<ul>';
      ex.tips.forEach(tip => {
        html += '<li>' + tip + '</li>';
      });
      html += '</ul></div></div>';

      // Science Note
      html += '<button class="science-note-toggle" data-toggle="science-' + idx + '">';
      html += '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
      html += ' Why this exercise?';
      html += '</button>';
      html += '<div class="science-note-content" id="science-' + idx + '">';
      html += '<div class="science-note-inner">' + ex.science + '</div>';
      html += '</div>';

      html += '</div>'; // end exercise-card
    });

    return html;
  }

  // ── CARDIO DAY ─────────────────────────────────────────────

  function renderCardioDay(dayData) {
    let html = '';

    // Timer
    const totalSec = dayData.timerMinutes * 60;
    html += '<div class="cardio-timer">';
    html += '<div class="cardio-timer-display" id="cardioTimerDisplay">' + formatTime(cardioTimerRunning || cardioTimerElapsed > 0 ? cardioTimerElapsed : totalSec) + '</div>';
    html += '<div class="cardio-timer-label">TARGET: ' + dayData.timerMinutes + ' MINUTES</div>';
    html += '<div class="cardio-timer-controls">';
    html += '<button class="cardio-timer-btn primary" id="cardioStartPause" data-target="' + totalSec + '">' + (cardioTimerRunning ? 'PAUSE' : 'START') + '</button>';
    html += '<button class="cardio-timer-btn secondary" id="cardioReset">RESET</button>';
    html += '</div></div>';

    // Details
    dayData.details.forEach((section, si) => {
      html += '<div class="cardio-card" style="animation-delay:' + ((si + 1) * 0.1) + 's">';
      html += '<h3>' + section.heading + '</h3>';
      html += '<ul>';
      section.items.forEach(item => {
        html += '<li>' + item + '</li>';
      });
      html += '</ul></div>';
    });

    return html;
  }

  // ── RECOVERY DAY ───────────────────────────────────────────

  function renderRecoveryDay(dayData) {
    let html = '';

    html += '<div class="cardio-card">';
    html += '<h3>PROTOCOL</h3>';
    html += '<p style="margin-bottom:16px">' + dayData.description + '</p>';

    dayData.protocol.forEach(phase => {
      html += '<div style="display:flex;gap:12px;align-items:center;margin-bottom:10px;padding:10px 14px;background:' + (phase.phase === 'HOT' ? 'rgba(255,107,53,0.08)' : 'rgba(0,212,255,0.08)') + ';border-radius:8px;border:1px solid ' + (phase.phase === 'HOT' ? 'rgba(255,107,53,0.15)' : 'rgba(0,212,255,0.15)') + '">';
      html += '<div style="font-family:var(--font-display);font-size:1.1rem;letter-spacing:2px;color:' + (phase.phase === 'HOT' ? 'var(--accent-orange)' : 'var(--accent-cyan)') + '">' + phase.phase + '</div>';
      html += '<div><div style="font-size:0.82rem;font-weight:600;color:var(--text-primary)">' + phase.duration + '</div>';
      html += '<div style="font-size:0.72rem;color:var(--text-secondary)">' + phase.detail + '</div></div>';
      html += '</div>';
    });

    html += '<div style="margin-top:16px;font-size:0.82rem;color:var(--text-secondary)">Repeat for <strong style="color:var(--text-primary)">' + dayData.rounds + ' rounds</strong></div>';

    // Round tracker
    html += '<div class="recovery-rounds">';
    for (let i = 1; i <= 5; i++) {
      const done = recoveryRounds[i] ? ' done' : '';
      html += '<button class="recovery-round' + done + '" data-round="' + i + '">ROUND ' + i + '</button>';
    }
    html += '</div>';
    html += '</div>';

    // Notes
    html += '<div class="cardio-card" style="animation-delay:0.15s">';
    html += '<h3>NOTES</h3>';
    html += '<ul>';
    dayData.notes.forEach(note => {
      html += '<li>' + note + '</li>';
    });
    html += '</ul></div>';

    return html;
  }

  // ── HIIT DAY ───────────────────────────────────────────────

  function renderHIITDay(dayData) {
    let html = '';

    // Interval Timer
    html += '<div class="cardio-timer">';
    html += '<div class="cardio-timer-display" id="hiitTimerDisplay">00:20</div>';
    html += '<div class="cardio-timer-label" id="hiitPhaseLabel">WORK PHASE — TAP START</div>';
    html += '<div class="cardio-timer-controls">';
    html += '<button class="cardio-timer-btn primary" id="hiitStartPause">START</button>';
    html += '<button class="cardio-timer-btn secondary" id="hiitReset">RESET</button>';
    html += '</div>';

    // Round tracker
    html += '<div class="hiit-rounds">';
    for (let i = 1; i <= dayData.rounds; i++) {
      const state = hiitRounds[i] === 'done' ? ' done' : (hiitRounds[i] === 'active' ? ' active' : '');
      html += '<div class="hiit-round' + state + '" data-round="' + i + '">R' + i + '</div>';
    }
    html += '</div></div>';

    // Details
    dayData.details.forEach((section, si) => {
      html += '<div class="cardio-card" style="animation-delay:' + ((si + 1) * 0.1) + 's">';
      html += '<h3>' + section.heading + '</h3>';
      html += '<ul>';
      section.items.forEach(item => {
        html += '<li>' + item + '</li>';
      });
      html += '</ul></div>';
    });

    return html;
  }

  // ── WEEK OVERVIEW ──────────────────────────────────────────

  function renderWeekOverview() {
    let html = '<div class="week-overview">';
    html += '<div class="week-overview-title">WEEKLY OVERVIEW</div>';
    html += '<div class="week-cards">';

    const dayTypes = [
      { short: 'SUN', type: 'Zone 2 Cardio', focus: '60-75 min endurance' },
      { short: 'MON', type: 'Legs', focus: 'Quads, Hamstrings, Calves' },
      { short: 'TUE', type: 'Recovery', focus: 'Heat & Cold Exposure' },
      { short: 'WED', type: 'Torso Push/Pull', focus: 'Chest, Back, Shoulders' },
      { short: 'THU', type: 'Moderate Cardio', focus: '35 min @ 75-80%' },
      { short: 'FRI', type: 'HIIT / Sprints', focus: 'Tabata intervals' },
      { short: 'SAT', type: 'Arms & Calves', focus: 'Biceps, Triceps, Neck' }
    ];

    dayTypes.forEach((d, i) => {
      const isToday = i === todayDay;
      const hasLogs = Object.keys(workoutLogs).some(k => k.startsWith(i + '_') && workoutLogs[k].length > 0);
      html += '<div class="week-card' + (isToday ? ' today-card' : '') + '" data-weekday="' + i + '">';
      html += '<div class="week-card-day">' + d.short + '</div>';
      html += '<div class="week-card-info">';
      html += '<div class="week-card-type">' + d.type + '</div>';
      html += '<div class="week-card-focus">' + d.focus + '</div>';
      html += '</div>';
      html += '<div class="week-card-indicator' + (hasLogs ? ' visible' : '') + '"></div>';
      html += '</div>';
    });

    html += '</div></div>';
    return html;
  }

  // ── EVENT LISTENERS ────────────────────────────────────────

  function attachWorkoutListeners(dayData, isToday) {
    // Form guide toggles
    document.querySelectorAll('.form-guide-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.toggle);
        btn.classList.toggle('open');
        target.classList.toggle('open');
      });
    });

    // Science note toggles
    document.querySelectorAll('.science-note-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.toggle);
        btn.classList.toggle('open');
        target.classList.toggle('open');
      });
    });

    // Log set buttons
    if (isToday) {
      document.querySelectorAll('.btn-log-set').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.dataset.exercise);
          openLogModal(idx);
        });
      });
    }

    // Week cards
    document.querySelectorAll('.week-card').forEach(card => {
      card.addEventListener('click', () => {
        selectedDay = parseInt(card.dataset.weekday);
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    // Cardio timer
    const cardioStart = document.getElementById('cardioStartPause');
    const cardioReset = document.getElementById('cardioReset');
    if (cardioStart) {
      const target = parseInt(cardioStart.dataset.target);
      cardioTimerTarget = target;
      if (!cardioTimerRunning && cardioTimerElapsed === 0) {
        cardioTimerElapsed = target;
      }
      cardioStart.addEventListener('click', () => toggleCardioTimer());
      cardioReset.addEventListener('click', () => resetCardioTimer());
    }

    // HIIT timer
    const hiitStart = document.getElementById('hiitStartPause');
    const hiitReset = document.getElementById('hiitReset');
    if (hiitStart) {
      hiitStart.addEventListener('click', () => toggleHIITTimer());
      hiitReset.addEventListener('click', () => resetHIITTimer());
    }

    // HIIT round taps
    document.querySelectorAll('.hiit-round').forEach(el => {
      el.addEventListener('click', () => {
        const r = parseInt(el.dataset.round);
        hiitRounds[r] = hiitRounds[r] === 'done' ? null : 'done';
        render();
      });
    });

    // Recovery round taps
    document.querySelectorAll('.recovery-round').forEach(el => {
      el.addEventListener('click', () => {
        const r = parseInt(el.dataset.round);
        recoveryRounds[r] = !recoveryRounds[r];
        render();
      });
    });
  }

  // ── DAY SELECTOR ───────────────────────────────────────────

  document.querySelectorAll('.day-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedDay = parseInt(btn.dataset.day);
      render();
    });
  });

  // ── SCHEDULE TOGGLE ────────────────────────────────────────

  document.getElementById('btnScheduleA').addEventListener('click', () => {
    currentSchedule = 'A';
    document.getElementById('btnScheduleA').classList.add('active');
    document.getElementById('btnScheduleB').classList.remove('active');
    render();
  });

  document.getElementById('btnScheduleB').addEventListener('click', () => {
    currentSchedule = 'B';
    document.getElementById('btnScheduleB').classList.add('active');
    document.getElementById('btnScheduleA').classList.remove('active');
    render();
  });

  // ── LOG MODAL ──────────────────────────────────────────────

  function openLogModal(exerciseIdx) {
    currentLogExercise = exerciseIdx;
    const dayData = PROTOCOL[selectedDay];
    const exercises = getExercises(dayData);
    const ex = exercises[exerciseIdx];
    const logs = getLogsForExercise(exerciseIdx);

    document.getElementById('logModalExercise').textContent = ex.name;
    document.getElementById('logModalTitle').textContent = 'LOG SET ' + (logs.length + 1) + ' OF ' + ex.sets;

    // Pre-fill with last logged values if any
    if (logs.length > 0) {
      const last = logs[logs.length - 1];
      document.getElementById('logWeight').value = last.weight;
      document.getElementById('logReps').value = last.reps;
      document.getElementById('logRPE').value = last.rpe;
      document.getElementById('rpeValue').textContent = last.rpe;
    } else {
      document.getElementById('logWeight').value = 0;
      document.getElementById('logReps').value = 8;
      document.getElementById('logRPE').value = 7;
      document.getElementById('rpeValue').textContent = '7';
    }

    document.getElementById('logModal').classList.add('open');
  }

  document.getElementById('logCancel').addEventListener('click', () => {
    document.getElementById('logModal').classList.remove('open');
    currentLogExercise = null;
  });

  document.getElementById('logSave').addEventListener('click', () => {
    const weight = parseInt(document.getElementById('logWeight').value) || 0;
    const reps = parseInt(document.getElementById('logReps').value) || 0;
    const rpe = parseInt(document.getElementById('logRPE').value) || 7;

    if (currentLogExercise !== null) {
      addLogForExercise(currentLogExercise, weight, reps, rpe);
    }
    document.getElementById('logModal').classList.remove('open');
    currentLogExercise = null;
    render();
  });

  // Stepper buttons
  document.getElementById('weightUp').addEventListener('click', () => {
    const el = document.getElementById('logWeight');
    el.value = parseInt(el.value || 0) + 5;
  });
  document.getElementById('weightDown').addEventListener('click', () => {
    const el = document.getElementById('logWeight');
    el.value = Math.max(0, parseInt(el.value || 0) - 5);
  });
  document.getElementById('repsUp').addEventListener('click', () => {
    const el = document.getElementById('logReps');
    el.value = parseInt(el.value || 0) + 1;
  });
  document.getElementById('repsDown').addEventListener('click', () => {
    const el = document.getElementById('logReps');
    el.value = Math.max(1, parseInt(el.value || 0) - 1);
  });

  // RPE slider
  document.getElementById('logRPE').addEventListener('input', (e) => {
    document.getElementById('rpeValue').textContent = e.target.value;
  });

  // Close modal on backdrop click
  document.getElementById('logModal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('logModal')) {
      document.getElementById('logModal').classList.remove('open');
      currentLogExercise = null;
    }
  });

  // ── REST TIMER MODAL ───────────────────────────────────────

  function openRestTimer() {
    document.getElementById('restTimerModal').classList.add('open');
    updateTimerDisplay();
  }

  document.getElementById('restTimerFab').addEventListener('click', openRestTimer);

  document.getElementById('timerClose').addEventListener('click', () => {
    document.getElementById('restTimerModal').classList.remove('open');
  });

  document.getElementById('restTimerModal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('restTimerModal')) {
      document.getElementById('restTimerModal').classList.remove('open');
    }
  });

  // Timer presets
  document.querySelectorAll('.timer-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.timer-preset-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      restTimerSeconds = parseInt(btn.dataset.seconds);
      restTimerRemaining = restTimerSeconds;
      restTimerRunning = false;
      clearInterval(restTimerInterval);
      updateTimerDisplay();
      updateTimerIcons(false);
    });
  });

  // Start/Pause
  document.getElementById('timerStartPause').addEventListener('click', () => {
    if (restTimerRunning) {
      clearInterval(restTimerInterval);
      restTimerRunning = false;
      updateTimerIcons(false);
    } else {
      if (restTimerRemaining <= 0) restTimerRemaining = restTimerSeconds;
      restTimerRunning = true;
      updateTimerIcons(true);
      restTimerInterval = setInterval(() => {
        restTimerRemaining--;
        updateTimerDisplay();
        if (restTimerRemaining <= 0) {
          clearInterval(restTimerInterval);
          restTimerRunning = false;
          updateTimerIcons(false);
          // Flash effect
          document.getElementById('timerDisplay').style.color = 'var(--accent-orange)';
          setTimeout(() => {
            document.getElementById('timerDisplay').style.color = '';
          }, 2000);
        }
      }, 1000);
    }
  });

  // Reset
  document.getElementById('timerReset').addEventListener('click', () => {
    clearInterval(restTimerInterval);
    restTimerRunning = false;
    restTimerRemaining = restTimerSeconds;
    updateTimerDisplay();
    updateTimerIcons(false);
  });

  function updateTimerDisplay() {
    document.getElementById('timerDisplay').textContent = formatTime(restTimerRemaining);
  }

  function updateTimerIcons(running) {
    document.getElementById('timerPlayIcon').style.display = running ? 'none' : 'block';
    document.getElementById('timerPauseIcon').style.display = running ? 'block' : 'none';
  }

  // ── CARDIO TIMER ───────────────────────────────────────────

  function toggleCardioTimer() {
    const display = document.getElementById('cardioTimerDisplay');
    const btn = document.getElementById('cardioStartPause');
    if (!display || !btn) return;

    if (cardioTimerRunning) {
      clearInterval(cardioTimerInterval);
      cardioTimerRunning = false;
      btn.textContent = 'RESUME';
    } else {
      if (cardioTimerElapsed <= 0) cardioTimerElapsed = cardioTimerTarget;
      cardioTimerRunning = true;
      btn.textContent = 'PAUSE';
      cardioTimerInterval = setInterval(() => {
        cardioTimerElapsed--;
        const d = document.getElementById('cardioTimerDisplay');
        if (d) d.textContent = formatTime(Math.max(0, cardioTimerElapsed));
        if (cardioTimerElapsed <= 0) {
          clearInterval(cardioTimerInterval);
          cardioTimerRunning = false;
          const b = document.getElementById('cardioStartPause');
          if (b) b.textContent = 'DONE!';
        }
      }, 1000);
    }
  }

  function resetCardioTimer() {
    clearInterval(cardioTimerInterval);
    cardioTimerRunning = false;
    cardioTimerElapsed = cardioTimerTarget;
    const d = document.getElementById('cardioTimerDisplay');
    const b = document.getElementById('cardioStartPause');
    if (d) d.textContent = formatTime(cardioTimerTarget);
    if (b) b.textContent = 'START';
  }

  // ── HIIT TIMER ─────────────────────────────────────────────

  let hiitInterval = null;
  let hiitRunning = false;
  let hiitPhase = 'work'; // work or rest
  let hiitCurrentRound = 1;
  let hiitTimeLeft = 20;
  const HIIT_WORK = 20;
  const HIIT_REST = 10;
  const HIIT_TOTAL_ROUNDS = 8;

  function toggleHIITTimer() {
    const btn = document.getElementById('hiitStartPause');
    if (!btn) return;

    if (hiitRunning) {
      clearInterval(hiitInterval);
      hiitRunning = false;
      btn.textContent = 'RESUME';
    } else {
      hiitRunning = true;
      btn.textContent = 'PAUSE';
      hiitInterval = setInterval(() => {
        hiitTimeLeft--;
        const display = document.getElementById('hiitTimerDisplay');
        const label = document.getElementById('hiitPhaseLabel');

        if (hiitTimeLeft <= 0) {
          if (hiitPhase === 'work') {
            hiitRounds[hiitCurrentRound] = 'done';
            hiitPhase = 'rest';
            hiitTimeLeft = HIIT_REST;
            if (label) label.textContent = 'REST — ROUND ' + hiitCurrentRound + ' DONE';
            if (label) label.style.color = 'var(--accent-cyan)';
          } else {
            hiitCurrentRound++;
            if (hiitCurrentRound > HIIT_TOTAL_ROUNDS) {
              clearInterval(hiitInterval);
              hiitRunning = false;
              if (display) display.textContent = '00:00';
              if (label) { label.textContent = 'ALL ROUNDS COMPLETE!'; label.style.color = 'var(--success)'; }
              const b = document.getElementById('hiitStartPause');
              if (b) b.textContent = 'DONE!';
              renderHIITRounds();
              return;
            }
            hiitPhase = 'work';
            hiitTimeLeft = HIIT_WORK;
            hiitRounds[hiitCurrentRound] = 'active';
            if (label) { label.textContent = 'WORK — ROUND ' + hiitCurrentRound; label.style.color = 'var(--accent-orange)'; }
          }
          renderHIITRounds();
        }

        if (display) display.textContent = formatTime(Math.max(0, hiitTimeLeft));
      }, 1000);

      hiitRounds[hiitCurrentRound] = 'active';
      renderHIITRounds();
      const label = document.getElementById('hiitPhaseLabel');
      if (label) { label.textContent = 'WORK — ROUND ' + hiitCurrentRound; label.style.color = 'var(--accent-orange)'; }
    }
  }

  function resetHIITTimer() {
    clearInterval(hiitInterval);
    hiitRunning = false;
    hiitPhase = 'work';
    hiitCurrentRound = 1;
    hiitTimeLeft = HIIT_WORK;
    hiitRounds = {};
    const display = document.getElementById('hiitTimerDisplay');
    const label = document.getElementById('hiitPhaseLabel');
    const btn = document.getElementById('hiitStartPause');
    if (display) display.textContent = formatTime(HIIT_WORK);
    if (label) { label.textContent = 'WORK PHASE — TAP START'; label.style.color = ''; }
    if (btn) btn.textContent = 'START';
    renderHIITRounds();
  }

  function renderHIITRounds() {
    document.querySelectorAll('.hiit-round').forEach(el => {
      const r = parseInt(el.dataset.round);
      el.classList.remove('active', 'done');
      if (hiitRounds[r] === 'done') el.classList.add('done');
      else if (hiitRounds[r] === 'active') el.classList.add('active');
    });
  }

  // ── GENERATE REPORT ────────────────────────────────────────

  document.getElementById('generateReport').addEventListener('click', () => {
    const dayData = PROTOCOL[todayDay];
    const date = formatDate(new Date());
    const dayName = DAY_NAMES[todayDay];

    let report = '═══════════════════════════════════════\n';
    report += '  HUBERMAN STRENGTH LAB — WORKOUT REPORT\n';
    report += '═══════════════════════════════════════\n\n';
    report += 'Date: ' + date + '\n';
    report += 'Day: ' + dayName + ' — ' + dayData.title + '\n';
    report += 'Schedule: ' + currentSchedule + (currentSchedule === 'A' ? ' (Strength)' : ' (Hypertrophy)') + '\n';
    report += '───────────────────────────────────────\n\n';

    let totalSets = 0;
    let totalReps = 0;
    let totalVolume = 0;

    if (dayData.type === 'resistance') {
      const exercises = getExercises(dayData);
      exercises.forEach((ex, idx) => {
        const logs = getLogsForExercise(idx);
        report += ex.name + '\n';
        report += '  Prescribed: ' + ex.sets + ' sets × ' + ex.reps + ' reps | Tempo: ' + ex.tempo + '\n';

        if (logs.length === 0) {
          report += '  No sets logged\n';
        } else {
          logs.forEach((log, si) => {
            report += '  Set ' + (si + 1) + ': ' + log.weight + 'lb × ' + log.reps + ' reps @ RPE ' + log.rpe + '\n';
            totalSets++;
            totalReps += log.reps;
            totalVolume += log.weight * log.reps;
          });
        }
        report += '\n';
      });
    } else {
      report += 'Non-resistance day (' + dayData.type + ')\n\n';
    }

    report += '───────────────────────────────────────\n';
    report += 'SUMMARY\n';
    report += '  Total Sets: ' + totalSets + '\n';
    report += '  Total Reps: ' + totalReps + '\n';
    report += '  Total Volume: ' + totalVolume.toLocaleString() + ' lb\n';
    report += '═══════════════════════════════════════\n';

    // Also generate CSV
    let csv = 'Date,Day,Schedule,Exercise,Set,Weight_lb,Reps,RPE,Volume\n';
    if (dayData.type === 'resistance') {
      const exercises = getExercises(dayData);
      exercises.forEach((ex, idx) => {
        const logs = getLogsForExercise(idx);
        if (logs.length === 0) {
          csv += '"' + date + '","' + dayName + '","' + currentSchedule + '","' + ex.name + '",0,0,0,0,0\n';
        } else {
          logs.forEach((log, si) => {
            csv += '"' + date + '","' + dayName + '","' + currentSchedule + '","' + ex.name + '",' + (si + 1) + ',' + log.weight + ',' + log.reps + ',' + log.rpe + ',' + (log.weight * log.reps) + '\n';
          });
        }
      });
    }

    // Download text report
    const textBlob = new Blob([report], { type: 'text/plain' });
    const textUrl = URL.createObjectURL(textBlob);
    const a = document.createElement('a');
    a.href = textUrl;
    a.download = 'huberman-workout-' + new Date().toISOString().split('T')[0] + '.txt';
    a.click();
    URL.revokeObjectURL(textUrl);

    // Download CSV
    setTimeout(() => {
      const csvBlob = new Blob([csv], { type: 'text/csv' });
      const csvUrl = URL.createObjectURL(csvBlob);
      const a2 = document.createElement('a');
      a2.href = csvUrl;
      a2.download = 'huberman-workout-' + new Date().toISOString().split('T')[0] + '.csv';
      a2.click();
      URL.revokeObjectURL(csvUrl);
    }, 500);
  });

  // ── PUBLIC API (for inline onclick) ────────────────────────

  window._app = {
    openRestTimer: openRestTimer,
    goToToday: function() {
      selectedDay = todayDay;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // ── INIT ───────────────────────────────────────────────────

  render();

})();
