const englishLabels = {
  'Цели на учењето': 'Learning objectives',
  'По часот ученикот ќе може да го објасни клучниот концепт, да реши основна задача и да го образложи одговорот со пример.':
    'By the end of the lesson, students will be able to explain the key concept, solve a basic problem, and justify an answer with an example.',
  Вовед: 'Introduction',
  'Поставете прашање: „Што веќе знаеме за оваа тема?“ Запишете ги идеите на табла и поврзете ги со целите на часот.':
    'Ask: “What do we already know about this topic?” Record ideas on the board and connect them to the lesson objectives.',
  'Клучни концепти': 'Key concepts',
  'Активности и примена': 'Activities and application',
  'Работете во парови:': 'Work in pairs:',
  'Самостојна примена:': 'Independent practice:',
  'Споредете ги пристапите. Објаснете зошто секој чекор е важен.':
    'Compare approaches. Explain why each step matters.',
  'Резиме и проверка': 'Summary and check',
  'Излезно ливче: напиши еден нов поим и едно прашање што сè уште го имаш.':
    'Exit ticket: write one new concept and one question you still have.',
  Вежби: 'Exercises',
  Основно: 'Beginner',
  Средно: 'Intermediate',
  Напредно: 'Advanced',
  'Упатство: прикажи ги чекорите и образложи го одговорот.':
    'Instructions: show your steps and explain your answer.',
  'Решенија за наставникот': 'Teacher solutions',
  'Важни поими': 'Important terms',
  'Решен пример': 'Worked example',
  Запомни: 'Remember',
  'Домашна работа': 'Homework',
  'Запиши го објаснувањето со свои зборови и подготви прашање за следниот час.':
    'Write the explanation in your own words and prepare a question for the next lesson.',
  'Идеја за час': 'Lesson idea',
  'Пробајте го пристапот „размисли — сподели со партнер — дискутирај“.':
    'Try the “think—pair—share” approach.',
  'Дајте две минути за самостојно размислување, па три минути за работа во парови.':
    'Allow two minutes for individual thinking, then three minutes for pair work.',
  'Побарајте секој пар да го објасни пристапот, не само одговорот.':
    'Ask each pair to explain its approach, not just the answer.',
  'Прво насока:': 'First, a hint:',
  'Пробај самостојно:': 'Try it yourself:',
  'Побарај „решение“ кога ќе бидеш подготвен да го споредиш одговорот.':
    'Ask for “solution” when you are ready to check your answer.',
  'Ова е ограничен демо пример. Поврзете AI за одговор на секое прашање.':
    'This is a limited demo example. Connect AI for answers to any question.',
};
const choose = (lang, mk, sq, en) =>
  lang === 'sq' ? sq : lang === 'en' ? (en ?? englishLabels[mk] ?? mk) : mk;
const datasets = {
  math: {
    mk: {
      title: 'Квадратни равенки',
      definition:
        'Квадратна равенка е равенка од облик ax² + bx + c = 0, каде a ≠ 0. Дискриминантата D = b² − 4ac го одредува бројот на реални решенија.',
      example:
        'Пример: x² − 5x + 6 = 0. Бараме два броја чиј производ е 6, а збир 5: 2 и 3. Затоа (x − 2)(x − 3) = 0, па x = 2 или x = 3. Проверка: 4 − 10 + 6 = 0 и 9 − 15 + 6 = 0.',
      summary:
        'Ако D > 0, има две различни реални решенија; ако D = 0, има едно двојно реално решение; ако D < 0, нема реални решенија. Формула: x = (−b ± √D) / (2a).',
      exercises: [
        'Реши x² = 9.',
        'Реши x² − 7x + 12 = 0.',
        'Правоаголник има површина 40 cm². Должината е 3 cm поголема од ширината. Одреди ги страните.',
      ],
      solutions: [
        'x = −3 или x = 3. И двата броја на квадрат даваат 9.',
        '(x − 3)(x − 4) = 0, па x = 3 или x = 4.',
        'w(w + 3) = 40 → w² + 3w − 40 = 0 → (w + 8)(w − 5) = 0. Бидејќи ширината е позитивна, w = 5 cm, должината е 8 cm.',
      ],
      questions: [
        [
          'Кои се решенијата на x² = 16?',
          ['−4 и 4', 'Само 4', '−8 и 8'],
          '−4 и 4',
          'Двата броја, −4 и 4, на квадрат даваат 16.',
        ],
        [
          'Равенката x² + 1 = 0 има реални решенија.',
          ['Точно', 'Неточно'],
          'Неточно',
          'Квадратот на реален број е ненегативен, па x² не може да биде −1.',
        ],
        [
          'Колкава е дискриминантата на x² − 6x + 9 = 0?',
          [],
          '0',
          'D = (−6)² − 4 · 1 · 9 = 36 − 36 = 0.',
        ],
      ],
    },
    sq: {
      title: 'Ekuacionet kuadratike',
      definition:
        'Ekuacioni kuadratik ka formën ax² + bx + c = 0, ku a ≠ 0. Diskriminanti D = b² − 4ac përcakton numrin e zgjidhjeve reale.',
      example:
        'Shembull: x² − 5x + 6 = 0. Kërkojmë dy numra me prodhim 6 dhe shumë 5: 2 dhe 3. Pra (x − 2)(x − 3) = 0, ndaj x = 2 ose x = 3. Kontrolli: 4 − 10 + 6 = 0 dhe 9 − 15 + 6 = 0.',
      summary:
        'Nëse D > 0, ka dy zgjidhje reale të ndryshme; nëse D = 0, ka një zgjidhje reale të dyfishtë; nëse D < 0, nuk ka zgjidhje reale. Formula: x = (−b ± √D) / (2a).',
      exercises: [
        'Zgjidh x² = 9.',
        'Zgjidh x² − 7x + 12 = 0.',
        'Një drejtkëndësh ka sipërfaqe 40 cm². Gjatësia është 3 cm më e madhe se gjerësia. Gjej brinjët.',
      ],
      solutions: [
        'x = −3 ose x = 3. Të dy numrat në katror japin 9.',
        '(x − 3)(x − 4) = 0, pra x = 3 ose x = 4.',
        'w(w + 3) = 40 → w² + 3w − 40 = 0 → (w + 8)(w − 5) = 0. Meqë gjerësia është pozitive, w = 5 cm dhe gjatësia është 8 cm.',
      ],
      questions: [
        [
          'Cilat janë zgjidhjet e x² = 16?',
          ['−4 dhe 4', 'Vetëm 4', '−8 dhe 8'],
          '−4 dhe 4',
          'Të dy numrat, −4 dhe 4, në katror japin 16.',
        ],
        [
          'Ekuacioni x² + 1 = 0 ka zgjidhje reale.',
          ['E vërtetë', 'E gabuar'],
          'E gabuar',
          'Katrori i një numri real është jonegativ, prandaj x² nuk mund të jetë −1.',
        ],
        [
          'Sa është diskriminanti i x² − 6x + 9 = 0?',
          [],
          '0',
          'D = (−6)² − 4 · 1 · 9 = 36 − 36 = 0.',
        ],
      ],
    },
  },
  code: {
    mk: {
      title: 'Циклуси во Python',
      definition:
        'Циклус е структура што повторува инструкции. Циклусот for поминува низ елементи од низа; while повторува додека условот е точен. Вовлекувањето го означува телото на циклусот.',
      example:
        'Пример:\nfor i in range(1, 4):\n    print(i)\nОвој код печати 1, 2 и 3. Горната граница 4 не е вклучена.',
      summary:
        'Користи for за позната колекција или број повторувања. Користи while кога повторувањето зависи од услов. Ажурирај ја контролната променлива за да избегнеш бесконечен циклус.',
      exercises: [
        'Напиши циклус што ги печати броевите од 1 до 3.',
        'Пресметај го збирот на броевите од 1 до 10 со циклус.',
        'Напиши програма што проверува дали бројот 17 е прост со тестирање делители до неговиот квадратен корен.',
      ],
      solutions: [
        'for i in range(1, 4):\n    print(i)',
        'total = 0\nfor i in range(1, 11):\n    total += i\nprint(total)  # 55',
        'n = 17\nis_prime = n >= 2\nfor d in range(2, int(n ** 0.5) + 1):\n    if n % d == 0:\n        is_prime = False\n        break\nprint(is_prime)  # True',
      ],
      questions: [
        [
          'Колку повторувања има for i in range(3)?',
          ['3', '4', '2'],
          '3',
          'range(3) ги дава вредностите 0, 1 и 2.',
        ],
        [
          'Циклусот while мора да се изврши барем еднаш.',
          ['Точно', 'Неточно'],
          'Неточно',
          'Ако условот е неточен на почетокот, телото не се извршува.',
        ],
        [
          'Колкав е збирот на броевите во range(1, 5)?',
          [],
          '10',
          '1 + 2 + 3 + 4 = 10. Горната граница 5 е исклучена.',
        ],
      ],
    },
    sq: {
      title: 'Ciklet në Python',
      definition:
        'Cikli është një strukturë që përsërit udhëzime. Cikli for kalon nëpër elementet e një sekuence; while përsëritet sa kohë kushti është i vërtetë. Zhvendosja e rreshtit përcakton trupin e ciklit.',
      example:
        'Shembull:\nfor i in range(1, 4):\n    print(i)\nKy kod shtyp 1, 2 dhe 3. Kufiri i sipërm 4 nuk përfshihet.',
      summary:
        'Përdor for për një koleksion ose numër përsëritjesh të njohur. Përdor while kur përsëritja varet nga një kusht. Përditëso ndryshoren e kontrollit për të shmangur ciklet e pafundme.',
      exercises: [
        'Shkruaj një cikël që shtyp numrat nga 1 deri në 3.',
        'Llogarit shumën e numrave nga 1 deri në 10 me një cikël.',
        'Shkruaj një program që kontrollon nëse numri 17 është i thjeshtë, duke provuar pjesëtuesit deri te rrënja katrore e tij.',
      ],
      solutions: [
        'for i in range(1, 4):\n    print(i)',
        'total = 0\nfor i in range(1, 11):\n    total += i\nprint(total)  # 55',
        'n = 17\nis_prime = n >= 2\nfor d in range(2, int(n ** 0.5) + 1):\n    if n % d == 0:\n        is_prime = False\n        break\nprint(is_prime)  # True',
      ],
      questions: [
        [
          'Sa përsëritje ka for i in range(3)?',
          ['3', '4', '2'],
          '3',
          'range(3) jep vlerat 0, 1 dhe 2.',
        ],
        [
          'Cikli while duhet të ekzekutohet të paktën një herë.',
          ['E vërtetë', 'E gabuar'],
          'E gabuar',
          'Nëse kushti është i gabuar në fillim, trupi nuk ekzekutohet.',
        ],
        [
          'Sa është shuma e numrave në range(1, 5)?',
          [],
          '10',
          '1 + 2 + 3 + 4 = 10. Kufiri i sipërm 5 përjashtohet.',
        ],
      ],
    },
  },
  bio: {
    mk: {
      title: 'Фотосинтеза',
      definition:
        'Фотосинтеза е процес со кој растенијата ја претвораат светлосната енергија во хемиска енергија. Со помош на хлорофил, од вода и јаглерод диоксид се создаваат глукоза и кислород.',
      example:
        'Пример: растение на светлина може да создава глукоза. Лист покриен со непроѕирна хартија не добива светлина. По соодветна подготовка, тестот со јод може да покаже разлика во присуството на скроб. Демонстрацијата ја изведува наставник со соодветна лабораториска опрема.',
      summary:
        '6CO₂ + 6H₂O + светлосна енергија → C₆H₁₂O₆ + 6O₂. Хлоропластите се органели каде се одвива фотосинтезата. Светлината, достапноста на CO₂ и температурата влијаат врз брзината.',
      exercises: [
        'Наведи ги двете главни влезни материи во фотосинтезата.',
        'Објасни зошто растението расте побавно при недоволно светло.',
        'Предложи контролиран експеримент за влијанието на светлината врз фотосинтезата.',
      ],
      solutions: [
        'Вода (H₂O) и јаглерод диоксид (CO₂). Светлината е извор на енергија.',
        'Помалку светлина значи помалку енергија за фотосинтеза, па се создава помалку глукоза, ако другите услови се исти.',
        'Користи исти видови и големини растенија, еднакви вода, температура и CO₂; менувај само интензитет на светлина. Мери ослободен кислород во ист временски период, со повторувања.',
      ],
      questions: [
        [
          'Која органела ја извршува фотосинтезата?',
          ['Хлоропласт', 'Јадро', 'Рибозом'],
          'Хлоропласт',
          'Хлоропластите содржат хлорофил кој ја апсорбира светлината.',
        ],
        [
          'При фотосинтеза се ослободува кислород.',
          ['Точно', 'Неточно'],
          'Точно',
          'Кислородот е еден од производите на фотосинтезата.',
        ],
        [
          'Колку молекули CO₂ има на левата страна на избалансираната равенка за една молекула глукоза?',
          [],
          '6',
          'Глукозата има 6 јаглеродни атоми, па се потребни 6 CO₂.',
        ],
      ],
    },
    sq: {
      title: 'Fotosinteza',
      definition:
        'Fotosinteza është procesi me të cilin bimët shndërrojnë energjinë e dritës në energji kimike. Me ndihmën e klorofilit, nga uji dhe dioksidi i karbonit prodhohen glukozë dhe oksigjen.',
      example:
        'Shembull: një bimë në dritë mund të prodhojë glukozë. Një gjethe e mbuluar me letër të patejdukshme nuk merr dritë. Pas përgatitjes së duhur, testi me jod mund të tregojë ndryshim në praninë e niseshtesë. Demonstrimin e kryen mësuesi me pajisje të përshtatshme laboratorike.',
      summary:
        '6CO₂ + 6H₂O + energji drite → C₆H₁₂O₆ + 6O₂. Kloroplastet janë organelet ku zhvillohet fotosinteza. Drita, disponueshmëria e CO₂ dhe temperatura ndikojnë në shpejtësinë e saj.',
      exercises: [
        'Emërto dy lëndët kryesore hyrëse të fotosintezës.',
        'Shpjego pse bima rritet më ngadalë kur nuk ka dritë të mjaftueshme.',
        'Propozo një eksperiment të kontrolluar për ndikimin e dritës në fotosintezë.',
      ],
      solutions: [
        'Uji (H₂O) dhe dioksidi i karbonit (CO₂). Drita është burimi i energjisë.',
        'Më pak dritë do të thotë më pak energji për fotosintezën, pra prodhohet më pak glukozë, nëse kushtet e tjera janë të njëjta.',
        'Përdor bimë të të njëjtit lloj dhe madhësi, me ujë, temperaturë dhe CO₂ të barabartë; ndrysho vetëm intensitetin e dritës. Mat oksigjenin e çliruar për të njëjtën kohë, me përsëritje.',
      ],
      questions: [
        [
          'Cila organelë kryen fotosintezën?',
          ['Kloroplasti', 'Bërthama', 'Ribozomi'],
          'Kloroplasti',
          'Kloroplastet përmbajnë klorofil që përthith dritën.',
        ],
        [
          'Gjatë fotosintezës çlirohet oksigjen.',
          ['E vërtetë', 'E gabuar'],
          'E vërtetë',
          'Oksigjeni është një nga produktet e fotosintezës.',
        ],
        [
          'Sa molekula CO₂ ka në anën e majtë të ekuacionit të barazuar për një molekulë glukoze?',
          [],
          '6',
          'Glukoza ka 6 atome karboni, ndaj nevojiten 6 CO₂.',
        ],
      ],
    },
  },
  history: {
    mk: {
      title: 'Индустриска револуција',
      definition:
        'Индустриската револуција е премин од претежно рачно и занаетчиско производство кон машинско производство во фабрики. Започнала во Велика Британија во втората половина на XVIII век.',
      example:
        'Пример: механизацијата на текстилното производство ја зголемила продуктивноста. Парната машина овозможила фабриките да зависат помалку од водната сила.',
      summary:
        'Клучни поими: механизација, фабрички систем, урбанизација и парна машина. Последиците вклучуваат раст на производството, преселби во градовите и промени во условите за работа.',
      exercises: [
        'Во која земја започнала Индустриската револуција?',
        'Наведи две последици од механизацијата.',
        'Спореди го влијанието на фабричкиот систем врз сопствениците и работниците.',
      ],
      solutions: [
        'Велика Британија.',
        'Зголемена продуктивност и урбанизација.',
        'Сопствениците можеле да го зголемат производството и добивката. Работниците добивале платена работа, но често се соочувале со долги смени и опасни услови.',
      ],
      questions: [
        [
          'Каде започнала Индустриската револуција?',
          ['Велика Британија', 'Јапонија', 'Бразил'],
          'Велика Британија',
          'Раната индустријализација започнала во Велика Британија.',
        ],
        [
          'Урбанизација означува раст на градовите.',
          ['Точно', 'Неточно'],
          'Точно',
          'Работните места во фабриките привлекувале население во градовите.',
        ],
        [
          'Во кој век започнала Индустриската револуција? Напиши број.',
          [],
          '18',
          'Почетоците се во втората половина на XVIII век.',
        ],
      ],
    },
    sq: {
      title: 'Revolucioni Industrial',
      definition:
        'Revolucioni Industrial është kalimi nga prodhimi kryesisht me dorë dhe artizanal te prodhimi me makina në fabrika. Filloi në Britaninë e Madhe në gjysmën e dytë të shekullit XVIII.',
      example:
        'Shembull: mekanizimi i prodhimit të tekstileve rriti produktivitetin. Makina me avull mundësoi që fabrikat të vareshin më pak nga fuqia e ujit.',
      summary:
        'Konceptet kryesore: mekanizimi, sistemi i fabrikave, urbanizimi dhe makina me avull. Pasojat përfshijnë rritjen e prodhimit, shpërnguljen në qytete dhe ndryshimet në kushtet e punës.',
      exercises: [
        'Në cilin vend filloi Revolucioni Industrial?',
        'Përmend dy pasoja të mekanizimit.',
        'Krahaso ndikimin e sistemit të fabrikave te pronarët dhe punëtorët.',
      ],
      solutions: [
        'Britania e Madhe.',
        'Rritja e produktivitetit dhe urbanizimi.',
        'Pronarët mund të rrisnin prodhimin dhe fitimin. Punëtorët fitonin punë me pagesë, por shpesh përballeshin me orare të gjata dhe kushte të rrezikshme.',
      ],
      questions: [
        [
          'Ku filloi Revolucioni Industrial?',
          ['Britania e Madhe', 'Japonia', 'Brazili'],
          'Britania e Madhe',
          'Industrializimi i hershëm filloi në Britaninë e Madhe.',
        ],
        [
          'Urbanizimi nënkupton rritjen e qyteteve.',
          ['E vërtetë', 'E gabuar'],
          'E vërtetë',
          'Vendet e punës në fabrika tërhiqnin popullsinë drejt qyteteve.',
        ],
        [
          'Në cilin shekull filloi Revolucioni Industrial? Shkruaj numrin.',
          [],
          '18',
          'Fillimet janë në gjysmën e dytë të shekullit XVIII.',
        ],
      ],
    },
  },
};

// Authored English examples keep offline generated files in the language the
// teacher selected instead of silently falling back to Macedonian.
Object.assign(datasets.math, {
  en: {
    title: 'Quadratic Equations',
    definition:
      'A quadratic equation has the form ax² + bx + c = 0, where a ≠ 0. The discriminant D = b² − 4ac determines the number of real solutions.',
    example:
      'Example: x² − 5x + 6 = 0. Find two numbers whose product is 6 and sum is 5: 2 and 3. So (x − 2)(x − 3) = 0, giving x = 2 or x = 3. Check: 4 − 10 + 6 = 0 and 9 − 15 + 6 = 0.',
    summary:
      'If D > 0, there are two distinct real solutions; if D = 0, there is one repeated real solution; if D < 0, there are no real solutions. Formula: x = (−b ± √D) / (2a).',
    exercises: [
      'Solve x² = 9.',
      'Solve x² − 7x + 12 = 0.',
      'A rectangle has an area of 40 cm². Its length is 3 cm greater than its width. Find both sides.',
    ],
    solutions: [
      'x = −3 or x = 3. Both numbers square to 9.',
      '(x − 3)(x − 4) = 0, so x = 3 or x = 4.',
      'w(w + 3) = 40 → w² + 3w − 40 = 0 → (w + 8)(w − 5) = 0. Since the width is positive, w = 5 cm and the length is 8 cm.',
    ],
    questions: [
      [
        'What are the solutions of x² = 16?',
        ['−4 and 4', 'Only 4', '−8 and 8'],
        '−4 and 4',
        'Both −4 and 4 square to 16.',
      ],
      [
        'The equation x² + 1 = 0 has real solutions.',
        ['True', 'False'],
        'False',
        'The square of a real number is non-negative, so x² cannot equal −1.',
      ],
      [
        'What is the discriminant of x² − 6x + 9 = 0?',
        [],
        '0',
        'D = (−6)² − 4 · 1 · 9 = 36 − 36 = 0.',
      ],
    ],
  },
});
Object.assign(datasets.code, {
  en: {
    title: 'Loops in Python',
    definition:
      'A loop is a structure that repeats instructions. A for loop visits items in a sequence; a while loop repeats as long as its condition is true. Indentation marks the loop body.',
    example:
      'Example:\nfor i in range(1, 4):\n    print(i)\nThis code prints 1, 2, and 3. The upper bound 4 is not included.',
    summary:
      'Use for when the collection or number of repetitions is known. Use while when repetition depends on a condition. Update the control variable to avoid an infinite loop.',
    exercises: [
      'Write a loop that prints the numbers from 1 to 3.',
      'Use a loop to calculate the sum of the numbers from 1 to 10.',
      'Write a program that checks whether 17 is prime by testing divisors up to its square root.',
    ],
    solutions: [
      'for i in range(1, 4):\n    print(i)',
      'total = 0\nfor i in range(1, 11):\n    total += i\nprint(total)  # 55',
      'n = 17\nis_prime = n >= 2\nfor d in range(2, int(n ** 0.5) + 1):\n    if n % d == 0:\n        is_prime = False\n        break\nprint(is_prime)  # True',
    ],
    questions: [
      [
        'How many repetitions are in for i in range(3)?',
        ['3', '4', '2'],
        '3',
        'range(3) gives the values 0, 1, and 2.',
      ],
      [
        'A while loop must run at least once.',
        ['True', 'False'],
        'False',
        'If the condition is false at the start, the body does not run.',
      ],
      [
        'What is the sum of the numbers in range(1, 5)?',
        [],
        '10',
        '1 + 2 + 3 + 4 = 10. The upper bound 5 is excluded.',
      ],
    ],
  },
});
Object.assign(datasets.bio, {
  en: {
    title: 'Photosynthesis',
    definition:
      'Photosynthesis is the process by which plants convert light energy into chemical energy. With the help of chlorophyll, water and carbon dioxide are used to produce glucose and oxygen.',
    example:
      'Example: a plant in the light can produce glucose. A leaf covered with opaque paper receives no light. After proper preparation, an iodine test can reveal a difference in starch. A teacher should conduct the demonstration with suitable laboratory equipment.',
    summary:
      '6CO₂ + 6H₂O + light energy → C₆H₁₂O₆ + 6O₂. Chloroplasts are the organelles where photosynthesis takes place. Light, CO₂ availability, and temperature affect its rate.',
    exercises: [
      'Name the two main inputs of photosynthesis.',
      'Explain why a plant grows more slowly when it does not receive enough light.',
      'Propose a controlled experiment to investigate how light affects photosynthesis.',
    ],
    solutions: [
      'Water (H₂O) and carbon dioxide (CO₂). Light is the energy source.',
      'Less light means less energy for photosynthesis, so less glucose is produced when other conditions stay the same.',
      'Use plants of the same type and size, with equal water, temperature, and CO₂; change only light intensity. Measure oxygen released over the same period and repeat the trials.',
    ],
    questions: [
      [
        'Which organelle carries out photosynthesis?',
        ['Chloroplast', 'Nucleus', 'Ribosome'],
        'Chloroplast',
        'Chloroplasts contain chlorophyll, which absorbs light.',
      ],
      [
        'Oxygen is released during photosynthesis.',
        ['True', 'False'],
        'True',
        'Oxygen is one of the products of photosynthesis.',
      ],
      [
        'How many CO₂ molecules appear on the left side of the balanced equation for one glucose molecule?',
        [],
        '6',
        'Glucose has 6 carbon atoms, so 6 CO₂ molecules are needed.',
      ],
    ],
  },
});
Object.assign(datasets.history, {
  en: {
    title: 'The Industrial Revolution',
    definition:
      'The Industrial Revolution was the shift from mainly manual and craft production to machine production in factories. It began in Great Britain in the second half of the eighteenth century.',
    example:
      'Example: mechanized textile production increased productivity. The steam engine allowed factories to rely less on water power.',
    summary:
      'Key concepts: mechanization, the factory system, urbanization, and the steam engine. Effects included increased production, migration to cities, and changes in working conditions.',
    exercises: [
      'In which country did the Industrial Revolution begin?',
      'Name two effects of mechanization.',
      'Compare the effects of the factory system on owners and workers.',
    ],
    solutions: [
      'Great Britain.',
      'Increased productivity and urbanization.',
      'Owners could increase production and profit. Workers gained paid employment but often faced long shifts and dangerous conditions.',
    ],
    questions: [
      [
        'Where did the Industrial Revolution begin?',
        ['Great Britain', 'Japan', 'Brazil'],
        'Great Britain',
        'Early industrialization began in Great Britain.',
      ],
      [
        'Urbanization means the growth of cities.',
        ['True', 'False'],
        'True',
        'Factory jobs drew people to cities.',
      ],
      [
        'In which century did the Industrial Revolution begin? Enter a number.',
        [],
        '18',
        'It began in the second half of the eighteenth century.',
      ],
    ],
  },
});

export function demoPackage(config = {}) {
  const lang = config.lang === 'sq' ? 'sq' : config.lang === 'en' ? 'en' : 'mk',
    t = (a, b, c) => choose(lang, a, b, c),
    d =
      (datasets[config.subject] || datasets.math)[lang] ||
      (datasets[config.subject] || datasets.math).mk;
  const duration = Number(config.duration) || 45;
  const intro = Math.round(duration * 0.15),
    concept = Math.round(duration * 0.3),
    practice = Math.round(duration * 0.4),
    end = duration - intro - concept - practice;
  const difficulty = ['beginner', 'intermediate', 'advanced'];
  const labels = [t('Основно', 'Bazë'), t('Средно', 'Mesatar'), t('Напредно', 'I avancuar')];
  const quiz = d.questions.map(([prompt, options, answer, explanation], i) => ({
    prompt,
    options,
    answer,
    explanation,
    type: ['choice', 'boolean', 'short'][i],
    difficulty: difficulty[i],
    points: [2, 2, 4][i],
  }));
  return {
    title: d.title,
    source: 'demo',
    content: {
      lesson: `# ${d.title}\n\n## ${t('Цели на учењето', 'Objektivat e të nxënit')}\n${t('По часот ученикот ќе може да го објасни клучниот концепт, да реши основна задача и да го образложи одговорот со пример.', 'Pas orës nxënësi do të mund të shpjegojë konceptin kryesor, të zgjidhë një detyrë bazë dhe të arsyetojë përgjigjen me një shembull.')}\n\n## 1. ${t('Вовед', 'Hyrja')} · ${intro} min\n${t('Поставете прашање: „Што веќе знаеме за оваа тема?“ Запишете ги идеите на табла и поврзете ги со целите на часот.', 'Bëni pyetjen: “Çfarë dimë tashmë për këtë temë?” Shënoni idetë në tabelë dhe lidhini me objektivat e orës.')}\n\n## 2. ${t('Клучни концепти', 'Konceptet kryesore')} · ${concept} min\n${d.definition}\n\n${d.example}\n\n## 3. ${t('Активности и примена', 'Aktivitetet dhe zbatimi')} · ${practice} min\n1. ${t('Работете во парови:', 'Punoni në çifte:')} ${d.exercises[0]}\n2. ${t('Самостојна примена:', 'Zbatim i pavarur:')} ${d.exercises[1]}\n3. ${t('Споредете ги пристапите. Објаснете зошто секој чекор е важен.', 'Krahasoni qasjet. Shpjegoni pse çdo hap është i rëndësishëm.')}\n\n## 4. ${t('Резиме и проверка', 'Përmbledhja dhe kontrolli')} · ${end} min\n${d.summary}\n${t('Излезно ливче: напиши еден нов поим и едно прашање што сè уште го имаш.', 'Fletë dalëse: shkruaj një koncept të ri dhe një pyetje që ke ende.')}`,
      exercises: `# ${t('Вежби', 'Ushtrime')}: ${d.title}\n\n${d.exercises.map((e, i) => `## ${i + 1}. ${labels[i]}\n${e}\n${t('Упатство: прикажи ги чекорите и образложи го одговорот.', 'Udhëzim: paraqit hapat dhe arsyeto përgjigjen.')}`).join('\n\n')}\n\n## ${t('Решенија за наставникот', 'Zgjidhje për mësuesin')}\n${d.solutions.map((s, i) => `${i + 1}. ${s}`).join('\n\n')}`,
      notes: `# ${d.title}\n\n## ${t('Важни поими', 'Konceptet e rëndësishme')}\n${d.definition}\n\n## ${t('Решен пример', 'Shembull i zgjidhur')}\n${d.example}\n\n## ${t('Запомни', 'Mbaj mend')}\n${d.summary}\n\n## ${t('Домашна работа', 'Detyra shtëpie')}\n${d.exercises[config.difficulty === 'advanced' ? 2 : config.difficulty === 'beginner' ? 0 : 1]}\n${t('Запиши го објаснувањето со свои зборови и подготви прашање за следниот час.', 'Shkruaj shpjegimin me fjalët e tua dhe përgatit një pyetje për orën e ardhshme.')}`,
      quiz,
    },
  };
}

export function demoChat(messages, lang, role) {
  const text = messages.at(-1)?.content.toLowerCase() || '';
  const subject = /python|програм|program|цикл|cikl/.test(text)
    ? 'code'
    : /фото|foto|биол|biol/.test(text)
      ? 'bio'
      : /истор|histor|индустр|industr/.test(text)
        ? 'history'
        : 'math';
  const d = datasets[subject][lang] || datasets[subject].mk;
  const t = (a, b) => choose(lang, a, b);
  return {
    source: 'demo',
    content:
      role === 'teacher'
        ? `## ${t('Идеја за час', 'Ide për orën')}: ${d.title}\n${t('Пробајте го пристапот „размисли — сподели со партнер — дискутирај“.', 'Provoni qasjen “mendo — ndaj me partnerin — diskuto”.')}\n1. ${d.exercises[0]}\n2. ${t('Дајте две минути за самостојно размислување, па три минути за работа во парови.', 'Jepni dy minuta për mendim të pavarur dhe tri minuta për punë në çifte.')}\n3. ${t('Побарајте секој пар да го објасни пристапот, не само одговорот.', 'Kërkoni nga çdo çift të shpjegojë qasjen, jo vetëm përgjigjen.')}\n\n${d.definition}`
        : `## ${d.title}\n${d.definition}\n\n${t('Прво насока:', 'Fillimisht një udhëzim:')} ${d.summary}\n\n${t('Пробај самостојно:', 'Provo vetë:')} ${d.exercises[0]}\n${/решение|одговор|zgjidhje|përgjigje/.test(text) ? d.solutions[0] : t('Побарај „решение“ кога ќе бидеш подготвен да го споредиш одговорот.', 'Kërko “zgjidhje” kur të jesh gati të krahasosh përgjigjen.')}\n\n${t('Ова е ограничен демо пример. Поврзете AI за одговор на секое прашање.', 'Ky është një shembull demo i kufizuar. Lidhni AI për përgjigje ndaj çdo pyetjeje.')}`,
  };
}
