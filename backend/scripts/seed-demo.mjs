// Demo data for trying TrickTracker out, created through the real API so
// history rows, badge awards and progress seeding all happen as in normal use.
//
//   node scripts/seed-demo.mjs            (backend must be running on :3100)
//   API_URL=http://localhost:3100 node scripts/seed-demo.mjs
//   SEED_ADMIN_EMAIL=me@x.com SEED_ADMIN_PASSWORD=... node scripts/seed-demo.mjs
//
// Without SEED_ADMIN_*: creates a fresh "Flip Demo Academy" (refuses if the demo
// admin email exists). With them: logs in and fills that admin's (empty) academy.

const API = process.env.API_URL ?? 'http://localhost:3100';
const PASSWORD = 'Demo1234';
const ADMIN_EMAIL = 'admin@demo.test';

let token = '';

async function call(method, path, body, auth = token) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(auth && { Authorization: `Bearer ${auth}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    throw new Error(`${method} ${path} → ${res.status}: ${JSON.stringify(data?.message ?? data)}`);
  }
  return data;
}

// Deterministic "random" so every run looks the same.
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

// ─── Content ────────────────────────────────────────────────────────────────

const CURRICULA = [
  {
    name: 'Tumbling Foundations',
    description: 'Floor tumbling from first rolls to round-off back handspring.',
    lockMode: 'SOFT',
    certificateColorSet: 'GYMNASTICS_2',
    stages: [
      {
        name: 'Stage 1 · Rolls & Balance',
        unlockPercent: 0,
        items: [
          ['Forward roll', 'SKILL'],
          ['Backward roll', 'SKILL'],
          ['Straddle forward roll', 'SKILL'],
          ['Headstand hold', 'SKILL', 'SECONDS', 10],
          ['Log roll combo', 'TRICK'],
        ],
      },
      {
        name: 'Stage 2 · Hands & Wheels',
        unlockPercent: 60,
        items: [
          ['Handstand hold', 'SKILL', 'SECONDS', 15],
          ['Cartwheel', 'SKILL'],
          ['Bridge kick-over', 'SKILL'],
          ['One-handed cartwheel', 'TRICK'],
          ['Round-off', 'SKILL'],
        ],
      },
      {
        name: 'Stage 3 · Flight',
        unlockPercent: 70,
        items: [
          ['Back walkover', 'SKILL'],
          ['Front handspring', 'SKILL'],
          ['Round-off back handspring', 'TRICK'],
          ['Aerial cartwheel', 'TRICK'],
        ],
      },
    ],
  },
  {
    name: 'Trampoline Skills',
    description: 'Safe bouncing, body shapes and first somersaults.',
    lockMode: 'STRICT',
    certificateColorSet: 'GYMNASTICS_1',
    stages: [
      {
        name: 'Stage 1 · Control',
        unlockPercent: 0,
        items: [
          ['Straight jump', 'SKILL'],
          ['Tuck jump', 'SKILL'],
          ['Straddle jump', 'SKILL'],
          ['Controlled bounces', 'SKILL', 'REPS', 20],
        ],
      },
      {
        name: 'Stage 2 · Drops',
        unlockPercent: 75,
        items: [
          ['Seat drop', 'SKILL'],
          ['Front drop', 'SKILL'],
          ['Back drop', 'SKILL'],
          ['Swivel hips', 'TRICK'],
        ],
      },
      {
        name: 'Stage 3 · Rotation',
        unlockPercent: 75,
        items: [
          ['Half twist', 'SKILL'],
          ['Full twist', 'SKILL'],
          ['Front somersault', 'TRICK'],
          ['Back somersault', 'TRICK'],
        ],
      },
    ],
  },
  {
    name: 'Parkour Basics',
    description: 'Movement, landing and vaulting for urban obstacle courses.',
    lockMode: 'OFF',
    certificateColorSet: 'KARATE',
    stages: [
      {
        name: 'Stage 1 · Landing',
        unlockPercent: 0,
        items: [
          ['Precision landing', 'SKILL'],
          ['Parkour roll', 'SKILL'],
          ['Quadrupedal walk', 'SKILL', 'METERS', 20],
          ['Drop landing', 'SKILL'],
        ],
      },
      {
        name: 'Stage 2 · Vaults',
        unlockPercent: 50,
        items: [
          ['Safety vault', 'SKILL'],
          ['Speed vault', 'SKILL'],
          ['Lazy vault', 'SKILL'],
          ['Kong vault', 'TRICK'],
        ],
      },
      {
        name: 'Stage 3 · Walls',
        unlockPercent: 50,
        items: [
          ['Wall run', 'SKILL'],
          ['Cat leap', 'SKILL'],
          ['Tic tac', 'TRICK'],
          ['Wall flip', 'TRICK'],
        ],
      },
    ],
  },
];

const INSTRUCTORS = [
  { name: 'Elif', surname: 'Kaya', email: 'elif@demo.test', phone: '+90 555 100 0001' },
  { name: 'Mert', surname: 'Demir', email: 'mert@demo.test', phone: '+90 555 100 0002' },
  { name: 'Sara', surname: 'Yilmaz', email: 'sara@demo.test', phone: '+90 555 100 0003' },
];

const STUDENTS = [
  ['Ada', 'Aksoy', '2015-03-12'], ['Deniz', 'Arslan', '2014-07-02'], ['Ece', 'Bulut', '2016-01-25'],
  ['Kerem', 'Cetin', '2013-11-08'], ['Lara', 'Dogan', '2015-09-30'], ['Mira', 'Erdem', '2014-05-17'],
  ['Can', 'Gunes', '2012-12-03'], ['Zeynep', 'Kilic', '2013-04-21'], ['Emir', 'Ozturk', '2012-08-14'],
  ['Nil', 'Polat', '2014-02-09'], ['Arda', 'Sahin', '2011-06-27'], ['Defne', 'Tas', '2013-10-11'],
  ['Kaan', 'Uysal', '2011-03-05'], ['Elis', 'Yavuz', '2012-01-19'], ['Ozan', 'Yildiz', '2011-09-23'],
];

// [class name, level, schedule, curriculum index, instructor indexes, student indexes, progress bias]
const CLASSES = [
  ['Tumbling Minis', 1, 'Mon & Wed 16:30', 0, [0], [0, 1, 2, 3, 4, 5], 0.7],
  ['Trampoline Juniors', 2, 'Tue & Thu 17:00', 1, [1], [3, 5, 6, 7, 8, 9], 0.55],
  ['Parkour Crew', 3, 'Sat 11:00', 2, [2, 0], [8, 10, 11, 12, 13, 14], 0.6],
];

// Students that get a portal login (username = name.demo).
const STUDENT_LOGINS = [0, 3, 8];

// ─── Run ────────────────────────────────────────────────────────────────────

async function main() {
  await call('GET', '/health', undefined, '');

  if (process.env.SEED_ADMIN_EMAIL) {
    const login = await call(
      'POST',
      '/auth/login',
      { identifier: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD },
      '',
    );
    if (login.user.role !== 'ADMIN') throw new Error('That account is not an academy admin.');
    token = login.accessToken;
    console.log(`✓ signed in to ${login.user.academyName}`);
  } else {
    await registerDemoAcademy();
  }
  await seedContent();
}

async function registerDemoAcademy() {
  const reg = await call(
    'POST',
    '/auth/register',
    {
      academyName: 'Flip Demo Academy',
      timezone: 'Europe/Istanbul',
      firstName: 'Demo',
      lastName: 'Admin',
      email: ADMIN_EMAIL,
      password: PASSWORD,
    },
    '',
  ).catch((e) => {
    if (String(e.message).includes('409')) {
      throw new Error(`${ADMIN_EMAIL} already exists — the demo academy was seeded before.`);
    }
    throw e;
  });
  token = reg.accessToken;
  console.log('✓ academy + admin');
}

async function seedContent() {

  // Instructors (all with logins)
  const instructors = [];
  for (const i of INSTRUCTORS) {
    const created = await call('POST', '/instructors', i);
    await call('POST', `/instructors/${created.id}/login`, { email: i.email, password: PASSWORD });
    instructors.push(created);
  }
  console.log(`✓ ${instructors.length} instructors`);

  // Students
  const students = [];
  for (const [idx, [name, surname, dob]] of STUDENTS.entries()) {
    const created = await call('POST', '/students', {
      name,
      surname,
      dob,
      guardianName: `${pick(['Ayse', 'Fatma', 'Ali', 'Murat', 'Selin', 'Burak'])} ${surname}`,
      guardianPhone: `+90 555 200 ${String(1000 + idx).slice(-4)}`,
    });
    if (STUDENT_LOGINS.includes(idx)) {
      await call('POST', `/students/${created.id}/login`, {
        username: `${name.toLowerCase()}.demo`,
        password: PASSWORD,
      });
    }
    students.push(created);
  }
  console.log(`✓ ${students.length} students (${STUDENT_LOGINS.length} with logins)`);

  // Curricula → stages → items
  const curricula = [];
  for (const c of CURRICULA) {
    const cur = await call('POST', '/curricula', { name: c.name, description: c.description });
    // Lock mode is set after the progress is seeded (STRICT would refuse the
    // demo's out-of-order raises); start everything on OFF.
    await call('PATCH', `/curricula/${cur.id}`, {
      lockMode: 'OFF',
      certificateColorSet: c.certificateColorSet,
    });
    for (const st of c.stages) {
      const withStage = await call('POST', `/curricula/${cur.id}/stages`, { name: st.name });
      const stage = withStage.stages.at(-1);
      if (st.unlockPercent) {
        await call('PATCH', `/curricula/stages/${stage.id}`, { unlockPercent: st.unlockPercent });
      }
      await call('POST', `/curricula/stages/${stage.id}/skills`, {
        skills: st.items.map(([name, type, measureUnit, targetValue]) => ({
          name,
          type,
          ...(measureUnit && { measureUnit, targetValue }),
        })),
      });
    }
    curricula.push(await call('GET', `/curricula/${cur.id}`));
  }
  console.log(`✓ ${curricula.length} curricula with stages, skills and tricks`);

  // Badges + certificates (before progress, so they're earned while tracking)
  const badgeCount = await seedBadges(curricula);
  console.log(`✓ ${badgeCount} badges & certificates`);

  // Classes, link curriculum, enroll
  const classes = [];
  for (const [name, levelNumber, scheduleText, ci, ii, si, bias] of CLASSES) {
    const cls = await call('POST', '/classes', {
      name,
      levelNumber,
      scheduleText,
      instructorIds: ii.map((i) => instructors[i].id),
    });
    await call('PATCH', `/classes/${cls.id}/curriculum`, { curriculumId: curricula[ci].id });
    const detail = await call('POST', `/classes/${cls.id}/students`, {
      studentIds: si.map((i) => students[i].id),
    });
    classes.push({ ...detail, curriculum: curricula[ci], bias });
  }
  console.log(`✓ ${classes.length} classes with curriculum and students`);

  // Progress: earlier stages further along, measured items get values.
  const instructorTokens = {};
  for (const i of INSTRUCTORS) {
    instructorTokens[i.email] = (await call('POST', '/auth/login', { identifier: i.email, password: PASSWORD }, '')).accessToken;
  }
  let updates = 0;
  for (const cls of classes) {
    const coach = INSTRUCTORS[CLASSES.find((c) => c[0] === cls.name)[4][0]];
    const coachToken = instructorTokens[coach.email];
    for (const st of cls.students) {
      const rows = await call('GET', `/student-class-skills/enrollment/${st.studentClassId}`);
      const stageOrder = cls.curriculum.stages.map((s) => s.id);
      const talent = cls.bias + (rand() - 0.5) * 0.5;
      for (const row of rows) {
        const stageIdx = stageOrder.indexOf(row.curriculumSkill.stageId);
        const chance = talent - stageIdx * 0.28;
        const r = rand();
        let status = r < chance ? 3 : r < chance + 0.2 ? 2 : r < chance + 0.35 ? 1 : 0;
        if (status === 0) continue;
        const body = { status };
        if (rand() < 0.25) body.note = pick(['Great form!', 'Keep arms straight', 'Needs a spotter', 'Almost there', 'Work on the landing']);
        if (row.curriculumSkill.measureUnit) {
          const target = row.curriculumSkill.targetValue ?? 10;
          body.value = Math.round(target * (0.4 + rand() * 0.9));
          delete body.status; // let the target decide (auto-master)
        }
        // Half the updates come from the class's coach, half from the admin.
        await call('PATCH', `/student-class-skills/${row.id}`, body, rand() < 0.5 ? coachToken : token);
        updates++;
      }
    }
  }
  console.log(`✓ ${updates} tracker updates`);

  for (const [i, c] of CURRICULA.entries()) {
    await call('PATCH', `/curricula/${curricula[i].id}`, { lockMode: c.lockMode });
  }
  console.log('✓ lock modes (SOFT / STRICT / OFF)');

  // Monthly goals for this month: two open items per student in the first class.
  const month = new Date().toISOString().slice(0, 7);
  let goals = 0;
  for (const cls of classes) {
    for (const st of cls.students.slice(0, 4)) {
      const rows = await call('GET', `/student-class-skills/enrollment/${st.studentClassId}`);
      const open = rows.filter((r) => r.status < 3).slice(0, 2).map((r) => r.id);
      if (!open.length) continue;
      await call('POST', `/student-skill-goals/enrollment/${st.studentClassId}`, { monthKey: month, skillIds: open });
      goals += open.length;
    }
  }
  console.log(`✓ ${goals} monthly goals for ${month}`);

  const awards = await call('GET', '/badges/awards');
  console.log(`✓ ${awards.length} badges / certificates earned automatically`);

  console.log(`
Done. Logins (password for all: ${PASSWORD})
  Admin:       ${process.env.SEED_ADMIN_EMAIL ?? ADMIN_EMAIL}${process.env.SEED_ADMIN_EMAIL ? ' (your own password)' : ''}
  Instructors: ${INSTRUCTORS.map((i) => i.email).join(', ')}
  Students:    ${STUDENT_LOGINS.map((i) => `${STUDENTS[i][0].toLowerCase()}.demo`).join(', ')}
`);
}

async function seedBadges(curricula) {
  const [tumbling, trampoline, parkour] = curricula;
  const skillId = (cur, name) => cur.stages.flatMap((s) => s.skills).find((s) => s.name === name).id;
  const defs = [
    // Per-stage badges
    { name: 'Stage Star', description: 'Mastered 70% of a stage.', scope: 'STAGE', curriculumId: tumbling.id, icon: 'star', difficulty: 2,
      goals: [{ type: 'MASTERED_PERCENT', params: { percent: 70, itemType: 'ALL' } }] },
    { name: 'Bounce Boss', description: 'Mastered every skill of a stage.', scope: 'STAGE', curriculumId: trampoline.id, icon: 'zap', difficulty: 3,
      goals: [{ type: 'MASTERED_PERCENT', params: { percent: 100, itemType: 'SKILL' } }] },
    { name: 'Trick Hunter', description: 'Mastered half of the tricks in a class.', scope: 'CLASS', icon: 'flame', difficulty: 3,
      goals: [{ type: 'MASTERED_PERCENT', params: { percent: 50, itemType: 'TRICK' } }] },
    // Single-skill and measured goals
    { name: 'First Cartwheel', description: 'Landed a clean cartwheel.', scope: 'CLASS', curriculumId: tumbling.id, icon: 'sparkles', difficulty: 1,
      goals: [{ type: 'SKILL_MASTERED', params: { skillId: skillId(tumbling, 'Cartwheel') } }] },
    { name: 'Iron Handstand', description: 'Held a handstand for 20 seconds.', scope: 'CLASS', curriculumId: tumbling.id, icon: 'target', difficulty: 4,
      goals: [{ type: 'MEASUREMENT_AT_LEAST', params: { skillId: skillId(tumbling, 'Handstand hold'), value: 20 } }] },
    { name: 'Wall Runner', description: 'Ran up the wall.', scope: 'CLASS', curriculumId: parkour.id, icon: 'rocket', difficulty: 2,
      goals: [{ type: 'SKILL_MASTERED', params: { skillId: skillId(parkour, 'Wall run') } }] },
    // Level badge (earned on enroll)
    { name: 'Level 3 Athlete', description: 'Joined a level 3 class.', scope: 'GLOBAL', icon: 'award', difficulty: 1,
      goals: [{ type: 'MIN_LEVEL', params: { level: 3 } }] },
    // Certificates
    { name: 'Stage Complete', kind: 'CERTIFICATE', description: 'Completed a stage of Tumbling Foundations.', scope: 'STAGE', curriculumId: tumbling.id,
      colorLevel: 2, icon: 'medal', showSeal: true, shine: true, cornerStyle: 'LAUREL',
      certificateText: 'This certifies that {student} has completed {stage} of {class}.', signerName: 'Elif Kaya', signerTitle: 'Head Coach',
      goals: [{ type: 'MASTERED_PERCENT', params: { percent: 80, itemType: 'ALL' } }] },
    { name: 'Trampoline Graduate', kind: 'CERTIFICATE', description: 'Every stage at least 70% mastered.', scope: 'CLASS', curriculumId: trampoline.id,
      colorLevel: 4, icon: 'trophy', cornerStyle: 'DECO', signerName: 'Mert Demir', signerTitle: 'Coach',
      goals: [{ type: 'MASTERED_PERCENT', params: { percent: 70, itemType: 'ALL', perStage: true } }] },
    { name: 'Parkour Belt', kind: 'CERTIFICATE', description: 'Mastered 60% of Parkour Basics.', scope: 'CLASS', curriculumId: parkour.id,
      colorLevel: 3, icon: 'shield', cornerStyle: 'SASH', showSeal: true, signerName: 'Sara Yilmaz', signerTitle: 'Coach',
      goals: [{ type: 'MASTERED_PERCENT', params: { percent: 60, itemType: 'ALL' } }] },
  ];
  for (const d of defs) await call('POST', '/badges', d);
  return defs.length;
}

main().catch((e) => {
  console.error('✗', e.message);
  process.exit(1);
});
