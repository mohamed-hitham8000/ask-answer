export type QuestionCategory = 'light' | 'awkward' | 'bold' | 'midnight';

export interface QuestionBankItem {
  id: string;
  category: QuestionCategory;
  text: string;
}

export const QUESTION_CATEGORIES: Array<{
  id: QuestionCategory | 'all';
  label: string;
  description: string;
}> = [
  { id: 'all', label: 'كل التصنيفات', description: 'كوكتيل عشوائي من كل المستويات' },
  { id: 'light', label: 'خفيف ومضحك', description: 'عادات غريبة ومواقف يومية تضحك' },
  { id: 'awkward', label: 'مواقف محرجة', description: 'ذكريات بتكسف ولحظات يا ريت الأرض تتشق' },
  { id: 'bold', label: 'صراحة جريئة', description: 'انطباعات واعترافات بين الشلة' },
  { id: 'midnight', label: 'سهرة نص الليل', description: 'أسئلة آخر الليل وأسرار محدش يعرفها' },
];

export const QUESTIONS_BANK: QuestionBankItem[] = [
  // خفيف ومضحك (16)
  { id: 'l1', category: 'light', text: 'إيه أغرب أكلة أو مكس أكل بتحبه بس بتتكسف تعمله قدام الناس؟' },
  { id: 'l2', category: 'light', text: 'لو فتحت سجل البحث بتاعك في جوجل أو يوتيوب دلوقتي، إيه أكتر حاجة غريبة هتظهر؟' },
  { id: 'l3', category: 'light', text: 'إيه أغرب كذبة بيضاء قولتها عشان تهرب من خروجة وأنت أصلاً نايم في السرير؟' },
  { id: 'l4', category: 'light', text: 'إيه الحاجة التافهة جداً اللي بتعصبك لدرجة إنك ممكن تتخانق بسببها؟' },
  { id: 'l5', category: 'light', text: 'لو موبايلك وقع في إيد صحابك لمدة 30 ثانية ومفتوح، تفتكر هيفتحوا إيه الأول؟' },
  { id: 'l6', category: 'light', text: 'إيه الصوت أو الحركة اللي بتعملها لوحدك في الأوضة ولو حد شافك هيموت من الضحك؟' },
  { id: 'l7', category: 'light', text: 'إيه أسوأ هدية جاتلك في حياتك واضطريت تمثّل إنك طاير بيها من الفرحة؟' },
  { id: 'l8', category: 'light', text: 'كم مرة قولت "أنا في الطريق خلاص" وأنت لسه ملبستش أصلاً؟ احكي آخر مرة.' },
  { id: 'l9', category: 'light', text: 'إيه المسلسل أو الأغنية اللي عامل نفسك مش بتحبهم قدام الناس بس بتسمعهم في السر؟' },
  { id: 'l10', category: 'light', text: 'لو حياتك اتعملت فيلم كوميدي، إيه أكتر مشهد هياخد أوسكار في العشوائية؟' },
  { id: 'l11', category: 'light', text: 'إيه أكتر فلوس ضيعتها على حاجة تافهة جداً وندمت تاني يوم؟' },
  { id: 'l12', category: 'light', text: 'إيه الموهبة العجيبة أو التافهة اللي عندك ومش بتفيدك بأي حاجة في الحياة؟' },
  { id: 'l13', category: 'light', text: 'لو قعدت يوم كامل من غير موبايل ولا نت، إيه أول حاجة غريبة هتعملها من الزهق؟' },
  { id: 'l14', category: 'light', text: 'إيه أكتر إيموجي بتستخدمه غلط أو بتبعته عشان تخلص من الكلام؟' },
  { id: 'l15', category: 'light', text: 'لو صحيت بكرة لقيت نفسك مشهور فجأة على السوشيال ميديا، تتوقع هيكون بسبب إيه؟' },
  { id: 'l16', category: 'light', text: 'إيه أكتر حاجة في ثلاجتك دلوقتي بقالها شهور ومحدش عارف هي عايشة إزاي؟' },

  // مواقف محرجة (16)
  { id: 'a1', category: 'awkward', text: 'إيه أكتر رسالة بعتّها في الجروب الغلط أو للشخص الغلط ووقعت قلبك في رجليك؟' },
  { id: 'a2', category: 'awkward', text: 'احكي عن مرة عملت فيها إنك فاهم الكلام وأنت مش فاهم أي حاجة واتكشفت في الآخر.' },
  { id: 'a3', category: 'awkward', text: 'إيه أكتر وقعة أو خبطة محرجة حصلتلك في مكان عام وعملت نفسك ولا كأن حاجة حصلت؟' },
  { id: 'a4', category: 'awkward', text: 'عمرك شورت لحد افتكرته بيشاورلك وطلع بيشاور للي وراك؟ اتصرفت إزاي؟' },
  { id: 'a5', category: 'awkward', text: 'إيه أكتر مرة ناديت فيها حد باسم غلط في موقف مهم ومقدرتش تصلحها؟' },
  { id: 'a6', category: 'awkward', text: 'إيه الموقف اللي كنت عامل فيه ستوكر لحد وعملت لايك غصب عنك لصورة من 2017؟' },
  { id: 'a7', category: 'awkward', text: 'احكي عن مرة ضحكت فيها في وقت مينفعش تضحك فيه خالص ووشك اتقلب أحمر.' },
  { id: 'a8', category: 'awkward', text: 'إيه أكتر موقف محرج حصلك في أول يوم شغل أو جامعة أو عزومة؟' },
  { id: 'a9', category: 'awkward', text: 'عمرك نسيت تقفل المايك أو الكاميرا في مكالمة؟ إيه اللي اتسمع أو اتشاف؟' },
  { id: 'a10', category: 'awkward', text: 'إيه أكتر كذبة كذبتها عشان تبان فاهم أو روش واتكشفت بعدها بدقيقتين؟' },
  { id: 'a11', category: 'awkward', text: 'احكي عن مرة دخلت فيها محل غالي جداً، شوفت الأسعار، وخرجت بابتسامة عريضة عشان الكرامة.' },
  { id: 'a12', category: 'awkward', text: 'إيه أكتر حاجة محرجة أمك أو أبوك قالوها قدام صحابك وأنت نفسك تختفي؟' },
  { id: 'a13', category: 'awkward', text: 'عمرك سلمت على حد بحرارة وطلع متعرفوش أصلاً؟ كملت التمثيلية إزاي؟' },
  { id: 'a14', category: 'awkward', text: 'إيه أكتر فويس نوت بعتّه بالغلط وكان نفسك الأرض تنشق وتبلعك قبل ما يتسمع؟' },
  { id: 'a15', category: 'awkward', text: 'احكي عن مرة ركبت فيها مواصلة غلط أو نزلت في محطة غلط بس كملت مشي عشان متبانش تايه.' },
  { id: 'a16', category: 'awkward', text: 'إيه الموقف اللي افتكرت فيه إنك جامد في حاجة واتكسفت قدام الكل في ثانية؟' },

  // صراحة جريئة (16)
  { id: 'b1', category: 'bold', text: 'لو لازم تحذف تطبيق واحد من عند كل الموجودين في الغرفة عشان يبطلوا يضيعوا وقتهم، هتختار إيه؟' },
  { id: 'b2', category: 'bold', text: 'مين أكتر واحد في الشلة دي أول انطباع أخدته عنه كان غلط تماماً؟ وإيه كان الانطباع؟' },
  { id: 'b3', category: 'bold', text: 'إيه الصفة اللي فيك نفسك تغيرها بس كل مرة بترجع تعملها تاني؟' },
  { id: 'b4', category: 'bold', text: 'لو اكتشفت إن في حد من الموجودين هنا بيكلمك لمصلحة، تفتكر هيكون مين وبصراحة؟' },
  { id: 'b5', category: 'bold', text: 'إيه القرار اللي أخدته في حياتك وكل الناس قالولك بلاش، بس عملته وطلعوا هما الصح؟' },
  { id: 'b6', category: 'bold', text: 'لو تقدر تقرأ أفكار شخص واحد في الجلسة دي لمدة 5 دقايق، هتختار مين وليه؟' },
  { id: 'b7', category: 'bold', text: 'إيه الحاجة اللي عملتها زمان ولحد دلوقتي لما تفتكرها بالليل بتغطي وشك بالمخدة؟' },
  { id: 'b8', category: 'bold', text: 'مين في الشلة دي مستحيل تروحله لو احتجت نصيحة عاطفية؟' },
  { id: 'b9', category: 'bold', text: 'إيه أكتر حاجة بتخاف الناس تعرفها عن شخصيتك الحقيقية؟' },
  { id: 'b10', category: 'bold', text: 'عمرك قطعت علاقتك بحد من غير ما تقول السبب الحقيقي؟ إيه كان السبب؟' },
  { id: 'b11', category: 'bold', text: 'لو في سر عنك كل الموجودين في الأوضة يعرفوه ماعداك، تحب تعرفه ولا لأ؟' },
  { id: 'b12', category: 'bold', text: 'مين أكتر شخص في القعدة دي لو فتح مشروع هيفلس في أول أسبوع؟' },
  { id: 'b13', category: 'bold', text: 'إيه أكتر حاجة بتغير منها في سكات بس عمرك ما اعترفت بده؟' },
  { id: 'b14', category: 'bold', text: 'لو اتعرض عليك مبلغ كبير مقابل إنك تسيب جروب الشلة ده للأبد، هتقبل بكام؟' },
  { id: 'b15', category: 'bold', text: 'إيه آخر مرة عيّطت فيها بجد وكانت بسبب حاجة تافهة بس كانت القشة؟' },
  { id: 'b16', category: 'bold', text: 'لو هتدي لقب واحد مضحك لأكتر حد درامي في القعدة دي، هتقوله لمين؟' },

  // سهرة نص الليل (16)
  { id: 'm1', category: 'midnight', text: 'إيه أكتر فكرة مجنونة بتجيلك الساعة 3 الفجر وأنت صاحي بتبص في السقف؟' },
  { id: 'm2', category: 'midnight', text: 'لو رجعت بالزمن سنة واحدة ورا، إيه الرسالة من 3 كلمات اللي هتبعتها لنفسك؟' },
  { id: 'm3', category: 'midnight', text: 'إيه الحلم اللي حلمت بيه ومقدرتش تنساه لحد النهارده من غرابته؟' },
  { id: 'm4', category: 'midnight', text: 'إيه أكتر شخص اتعلمت منه درس قاسي بس شكرته بينك وبين نفسك بعدين؟' },
  { id: 'm5', category: 'midnight', text: 'لو تقدر تمسح ذكرى واحدة من دماغك، هتختار تمسح إيه؟' },
  { id: 'm6', category: 'midnight', text: 'إيه الاعتراف الصغير اللي شايله في قلبك بقالك فترة ومش لاقي وقت تقوله؟' },
  { id: 'm7', category: 'midnight', text: 'لو الدنيا وقفت بكرة والنهارده آخر سهرة ليك مع الشلة، تحب يقولوا عنك إيه؟' },
  { id: 'm8', category: 'midnight', text: 'إيه أكتر لحظة في حياتك حسيت فيها إنك مش لوحدك وإن الدنيا لسه بخير؟' },
  { id: 'm9', category: 'midnight', text: 'إيه الحاجة اللي نفسك تبدأها من زمان بس الكسل أو الخوف من كلام الناس مانعك؟' },
  { id: 'm10', category: 'midnight', text: 'لو تقدر تسأل نفسك بعد 10 سنين سؤال واحد بس، هتسأل إيه؟' },
  { id: 'm11', category: 'midnight', text: 'إيه أكتر قرار جريء خدته بنص الليل وغيرلك يومك أو حياتك؟' },
  { id: 'm12', category: 'midnight', text: 'مين الشخص اللي لو بعتلك رسالة الساعة 2 بالليل "انزل" هتنزل فوراً من غير ما تسأل فين؟' },
  { id: 'm13', category: 'midnight', text: 'إيه أكتر حاجة في شخصيتك اتحسنت في السنتين اللي فاتوا وأنت فخور بيها؟' },
  { id: 'm14', category: 'midnight', text: 'لو في باب واحد في حياتك قفلته ولسه ساعات بتبص عليه، إيه هو؟' },
  { id: 'm15', category: 'midnight', text: 'إيه الكلمة اللي لو حد قالهالك في لحظة تعب بترجعلك طاقتك فوراً؟' },
  { id: 'm16', category: 'midnight', text: 'قبل ما السهرة تخلص، قول حاجة حلوة أو شكر حقيقي لشخص موجود معانا في الغرفة.' },
];

function normalizeQuestion(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function pickNextQuestion(
  usedQuestions: string[],
  category: QuestionCategory | 'all' = 'all',
  customQuestions: QuestionBankItem[] = [],
  onlyCustom = false,
): QuestionBankItem & { isCustom?: boolean } {
  const usedSet = new Set(usedQuestions.map(normalizeQuestion));

  const customWithFlag = customQuestions.map((q) => ({ ...q, isCustom: true }));
  const builtInWithFlag = QUESTIONS_BANK.map((q) => ({ ...q, isCustom: false }));

  // 1. Prioritize unused custom questions matching category
  const customCategoryPool = customWithFlag.filter(
    (q) => (category === 'all' || q.category === category) && !usedSet.has(normalizeQuestion(q.text)),
  );
  if (customCategoryPool.length > 0) {
    return customCategoryPool[Math.floor(Math.random() * customCategoryPool.length)];
  }

  // 2. If onlyCustom requested, fall back to any unused custom question
  if (onlyCustom && customWithFlag.length > 0) {
    const anyUnusedCustom = customWithFlag.filter(
      (q) => !usedSet.has(normalizeQuestion(q.text)),
    );
    if (anyUnusedCustom.length > 0) {
      return anyUnusedCustom[Math.floor(Math.random() * anyUnusedCustom.length)];
    }
    const fullCustom =
      category === 'all'
        ? customWithFlag
        : customWithFlag.filter((q) => q.category === category);
    if (fullCustom.length > 0) {
      return fullCustom[Math.floor(Math.random() * fullCustom.length)];
    }
    return customWithFlag[Math.floor(Math.random() * customWithFlag.length)];
  }

  // 3. Any unused custom question before built-in bank when category === 'all' or exhausted
  const anyUnusedCustom = customWithFlag.filter(
    (q) => !usedSet.has(normalizeQuestion(q.text)),
  );
  if (category === 'all' && anyUnusedCustom.length > 0) {
    return anyUnusedCustom[Math.floor(Math.random() * anyUnusedCustom.length)];
  }

  // 4. Built-in questions matching category
  const primaryPool = builtInWithFlag.filter(
    (q) => (category === 'all' || q.category === category) && !usedSet.has(normalizeQuestion(q.text)),
  );
  if (primaryPool.length > 0) {
    return primaryPool[Math.floor(Math.random() * primaryPool.length)];
  }

  // 5. Fallback to any unused question across custom + built-in
  const combinedUnused = [...anyUnusedCustom, ...builtInWithFlag].filter(
    (q) => !usedSet.has(normalizeQuestion(q.text)),
  );
  if (combinedUnused.length > 0) {
    return combinedUnused[Math.floor(Math.random() * combinedUnused.length)];
  }

  // 6. If every single question was asked in this room, pick randomly from combined pool
  const combinedAll = [...customWithFlag, ...builtInWithFlag];
  const fullCategoryPool =
    category === 'all'
      ? combinedAll
      : combinedAll.filter((q) => q.category === category);
  return fullCategoryPool[Math.floor(Math.random() * fullCategoryPool.length)];
}
