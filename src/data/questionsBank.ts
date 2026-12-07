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
  // خفيف ومضحك (38)
  { id: 'nl1', category: 'light', text: 'إيه أغرب سبب خلاك تلغي مشوار في آخر 10 دقايق بعد ما كنت لابس؟' },
  { id: 'nl2', category: 'light', text: 'لو فتحت جاليري الموبايل بتاعك دلوقتي، إيه أكتر سكرين شوت غريبة هتلاقيها؟' },
  { id: 'nl3', category: 'light', text: 'إيه الأكلة اللي بتاكلها الساعة 3 الفجر ومتقدرش تعترف بيها قدام حد بيفهم في الأكل؟' },
  { id: 'nl4', category: 'light', text: 'إيه أكتر كرتون أو برنامج أطفال لسه بتتفرج عليه في السر وتستمتع بيه؟' },
  { id: 'nl5', category: 'light', text: 'لو نمت وصحيت لقيت نفسك بقيت مليونير، إيه أول حاجة تافهة جداً هتشتريها في نفس الساعة؟' },
  { id: 'nl6', category: 'light', text: 'إيه الجملة اللي دايماً بتقولها لأمك لما تتصل بيك وأنت مش فاضي عشان تقفل بسرعة؟' },
  { id: 'nl7', category: 'light', text: 'لو عملنا مسابقة لأكتر واحد بينام في أوقات غريبة في الشلة، مين هيكسب الكاس؟' },
  { id: 'nl8', category: 'light', text: 'إيه أكتر أغنية شعبية أو قديمة بتغنيها بحماس وأنت في الحمام وبتنكر قدام الناس؟' },
  { id: 'nl9', category: 'light', text: 'لو عندك ساعة واحدة بس تبقى فيها غير مرئي، هتستغلها في إيه؟' },
  { id: 'nl10', category: 'light', text: 'إيه أغرب حاجة اشتريتها أونلاين بالليل وصحيت الصبح تسأل نفسك أنا جبت دي ليه؟' },
  { id: 'nl11', category: 'light', text: 'إيه العادة الغريبة اللي بتعملها قبل ما تنام ومبتعرفش تنام من غيرها؟' },
  { id: 'nl12', category: 'light', text: 'لو سمّيت سيرتك الذاتية باسم أكلة مصرية، هتسميها إيه؟' },
  { id: 'nl13', category: 'light', text: 'إيه أكتر عذر مضحك قلته لمديرك أو دكتور الجامعة عشان تغيب أو تتأخر؟' },
  { id: 'nl14', category: 'light', text: 'لو موبايلك بينطق كل ما تفتحه ويقول الحقيقة، تتوقع هيقول عليك إيه النهارده؟' },
  { id: 'nl15', category: 'light', text: 'إيه الحاجة اللي كل الناس بتحبها وأنت شايفها أوفر جداً ومش فاهم الضجة عليها؟' },
  { id: 'nl16', category: 'light', text: 'لو دخلت مسابقة طبخ بـ 50 جنيه بس، إيه الأكلة اللي هتعملها وتبهر بيها لجنة التحكيم؟' },
  { id: 'nl17', category: 'light', text: 'إيه أكتر وقت في اليوم بتحس فيه إنك أذكى إنسان في الكوكب وبعدها بنص ساعة بتنسى مفاتيحك فين؟' },
  { id: 'nl18', category: 'light', text: 'لو اتعملك تمثال في ميدان عام، تفتكر هيكون بوضعية إيه؟' },
  { id: 'nl19', category: 'light', text: 'إيه أكتر تريند مشيت وراه زمان ودلوقتي بتتكسف من صورك فيه؟' },
  { id: 'nl20', category: 'light', text: 'لو اضطريت تاكل أكلة واحدة بس طول السنة الجاية، هتختار إيه؟' },
  { id: 'nl21', category: 'light', text: 'إيه أكتر كلمة إنجليزي كنت بتنطقها غلط سنين طويلة لحد ما حد صححهالك؟' },
  { id: 'nl22', category: 'light', text: 'لو جالك عرض تمثل دور في فيلم رعب، هتبقى البطل ولا أول واحد بيموت في الدقيقة الخامسة؟' },
  { id: 'nl23', category: 'light', text: 'إيه أغرب اسم كنت مسجل بيه حد على موبايلك وخفت يشوفه بالصدفة؟' },
  { id: 'nl24', category: 'light', text: 'إيه أكتر ساعة ندمت فيها إنك شربت قهوة بالليل؟ احكي اللي حصل.' },
  { id: 'nl25', category: 'light', text: 'لو عندك ريموت كنترول يوقف الزمن لمدة 10 دقايق كل يوم، هتعمل إيه؟' },
  { id: 'nl26', category: 'light', text: 'إيه الحاجة اللي بتقول لنفسك "هبدأها من السبت الجاي" بقالك 3 سنين؟' },
  { id: 'nl27', category: 'light', text: 'لو كلب أو قطة اتكلموا وقالوا رأيهم فيك، تفتكر هيشتكوا من إيه؟' },
  { id: 'nl28', category: 'light', text: 'إيه أكتر إشعار لو جالك على الموبايل دلوقتي هتقوم تنط من الفرحة؟' },
  { id: 'nl29', category: 'light', text: 'إيه أغرب مكان نمت فيه غصب عنك في حياتك؟' },
  { id: 'nl30', category: 'light', text: 'لو تقدر تبدل صوتك بصوت أي شخصية كرتون أو ممثل لمدة أسبوع، هتختار مين؟' },
  { id: 'nl31', category: 'light', text: 'إيه أكتر حاجة بتضيع منك جوه البيت وبتلاقيها في مكان مستحيل؟' },
  { id: 'nl32', category: 'light', text: 'لو اتقفشت وأنت بتتكلم مع نفسك بصوت عالي، بتعمل إيه عشان تلم الموقف؟' },
  { id: 'nl33', category: 'light', text: 'إيه أكتر مشروب لو شربته بتحس إن مزاجك اتصلح في 5 ثواني؟' },
  { id: 'nl34', category: 'light', text: 'لو شلتنا دخلت برنامج مسابقات، مين هيبقى القائد ومين اللي هيضيّع النقط كلها؟' },
  { id: 'nl35', category: 'light', text: 'إيه أكتر لعبة قديمة كنت مدمنها لدرجة إنك بتنسى تاكل بسببها؟' },
  { id: 'nl36', category: 'light', text: 'لو المراية بتاعتك بترد عليك، تتوقع قالتلك إيه النهارده الصبح؟' },
  { id: 'nl37', category: 'light', text: 'إيه الخرافة أو المعلومة الغريبة اللي كنت مصدقها وأنت صغير وطلعت فشنك؟' },
  { id: 'nl38', category: 'light', text: 'لو هتحط شعار لحياتك اليومين دول من جملة واحدة، هيبقى إيه؟' },

  // مواقف محرجة (38)
  { id: 'na1', category: 'awkward', text: 'إيه أكتر مرة عملت فيها ريبلاي على ستوري لحد بالخطأ وقلبك وقع من الخضّة؟' },
  { id: 'na2', category: 'awkward', text: 'احكي عن موقف دخلت فيه حمام غلط في مطعم أو مول واكتشفت متأخر.' },
  { id: 'na3', category: 'awkward', text: 'عمرك بعتّ سكرين شوت لشخص وهي أصلاً عن الشخص نفسه؟ اتصرفت إزاي؟' },
  { id: 'na4', category: 'awkward', text: 'إيه أكتر مرة بطنك عملت صوت عالي جداً في أوضة كلها سكات؟' },
  { id: 'na5', category: 'awkward', text: 'احكي عن مرة كنت بتتكلم على حد وحش وفجأة لقيته واقف وراك مباشرة.' },
  { id: 'na6', category: 'awkward', text: 'عمرك لبست بنطلون أو تيشيرت بالمقلوب أو بتيكت طالع ومشيت بيهم يوم كامل؟' },
  { id: 'na7', category: 'awkward', text: 'إيه أكتر موقف محرج حصلك وأنت بتحاول تتصور صورة روشة قدام ناس غرب؟' },
  { id: 'na8', category: 'awkward', text: 'احكي عن مرة مدّيت إيدك تسلم على حد واللي قدامك تجاهلك أو مدّ إيده لحد تاني.' },
  { id: 'na9', category: 'awkward', text: 'إيه أكتر مرة نسيت فيها اسم شخص عزيز عليك وأنت بتقدمه لحد تاني؟' },
  { id: 'na10', category: 'awkward', text: 'عمرك خبطت في إزاز نضيف جداً افتكرته مفتوح قدام الناس؟ احكي تفاصيل الخبطة.' },
  { id: 'na11', category: 'awkward', text: 'إيه أكتر مرة الكارت أو الفيزا رفضت تدفع الحساب قدام ناس كنت عايز تعزمهم؟' },
  { id: 'na12', category: 'awkward', text: 'احكي عن مرة فتحت باب عربية مش عربيتك وركبت كمان أو قربت تركب.' },
  { id: 'na13', category: 'awkward', text: 'عمرك عطست أو كحّيت في موقف رسمي وطلعت نتيجة غير متوقعة خالص؟' },
  { id: 'na14', category: 'awkward', text: 'إيه أكتر مرة بعتّ فيها قلب أو بوسة في الشات للشخص الغلط تماماً؟' },
  { id: 'na15', category: 'awkward', text: 'احكي عن موقف حاولت فيه تعمل نفسك رياضي وقوي واتصابت أو وقعت في ثانية.' },
  { id: 'na16', category: 'awkward', text: 'إيه أكتر مرة قعدت على كرسي واتكسر بيك قدام تجمع كبير؟' },
  { id: 'na17', category: 'awkward', text: 'عمرك قولت لدكتور أو مدرس أو مدير "يا ماما" أو "يا بابا" بالغلط؟' },
  { id: 'na18', category: 'awkward', text: 'احكي عن مرة عملت فيها عزومة أو طبخت لحد والأكل طلع كارثة لا تُؤكل.' },
  { id: 'na19', category: 'awkward', text: 'إيه أكتر مرة افتكرت فيها إنك قفلت المكالمة وفضلت تحكي كلام مينفعش يتسمع؟' },
  { id: 'na20', category: 'awkward', text: 'عمرك شخّرت أو اتكلمت وأنت نايم في مكان عام أو قدام صحابك؟ قالولك إيه؟' },
  { id: 'na21', category: 'awkward', text: 'إيه أكتر مرة كنت بتتمنظر بمعلومة قدام الناس وحد صححلك وطلعت بتهبد؟' },
  { id: 'na22', category: 'awkward', text: 'احكي عن مرة باب الحمام اتفتح عليك أو نسيت تقفله بالمفتاح في بيت حد.' },
  { id: 'na23', category: 'awkward', text: 'عمرك بعتّ ريكورد وأنت بتغني أو بتشتم لحد غريب بالغلط؟' },
  { id: 'na24', category: 'awkward', text: 'إيه أكتر مرة اتكعبلت فيها وأنت طالع على المسرح أو قدام قاعة كاملة؟' },
  { id: 'na25', category: 'awkward', text: 'احكي عن مرة حاولت تتصور سيلفي في الأسانسير وحد فتح الباب في نص الوضع الغريب.' },
  { id: 'na26', category: 'awkward', text: 'عمرك أكلت حاجة من تلاجة حد تاني أو شغلك واكتشفوا إنك أنت؟' },
  { id: 'na27', category: 'awkward', text: 'إيه أكتر موقف محرج حصلك مع سواق تاكسي أو أوبر ومكنتش عارف تهرب منه؟' },
  { id: 'na28', category: 'awkward', text: 'احكي عن مرة وقعت منك المعلقة أو الكوباية في مطعم هادي وكل الناس بصتلك.' },
  { id: 'na29', category: 'awkward', text: 'عمرك افتكرت واحدة حامل وسألتها هتولدي إمتى وطلع لأ؟ أو موقف شبهه؟' },
  { id: 'na30', category: 'awkward', text: 'إيه أكتر مرة نطقت فيها كلمة إنجليزي غلط في إنترفيو شغل أو برزنتيشن؟' },
  { id: 'na31', category: 'awkward', text: 'احكي عن مرة جالك زغطة أو ضحكة هيستيرية في عزاء أو موقف حزين.' },
  { id: 'na32', category: 'awkward', text: 'عمرك شربت من كوباية مش بتاعتك قدام صاحبها وأنت مفكرها بتاعتك؟' },
  { id: 'na33', category: 'awkward', text: 'إيه أكتر مرة نسيت فيها سوستة البنطلون مفتوحة وحد نبهك بعد فوات الأوان؟' },
  { id: 'na34', category: 'awkward', text: 'احكي عن مرة عملت فولو أو ستوك بالغلط لحد من طرف الإكس أو حد متخاصمين معاه.' },
  { id: 'na35', category: 'awkward', text: 'عمرك قولت "وأنت كمان" لكاشير أو جرسون قالك "بالهنا والشفا" أو "تذكرة سعيدة"؟' },
  { id: 'na36', category: 'awkward', text: 'إيه أكتر مرة رنيت على حد وأنت قايل لناس تانية إنك مشغول أو نايم؟' },
  { id: 'na37', category: 'awkward', text: 'احكي عن مرة البنطلون اتقطع منك وأنت بره البيت واضطريت تكمل اليوم.' },
  { id: 'na38', category: 'awkward', text: 'عمرك حطيت إيموجي بيضحك على بوست وفاة أو خبر حزين عشان ما قرأتش الكلام؟' },

  // صراحة جريئة (37)
  { id: 'nb1', category: 'bold', text: 'مين الشخص في الغرفة دي اللي تحس إنه بيخبي حاجات كتير ورا ضحكته؟' },
  { id: 'nb2', category: 'bold', text: 'لو لازم تقول حاجة بتضايقك في شخص معانا هنا بصراحة، هتقول إيه ولمين؟' },
  { id: 'nb3', category: 'bold', text: 'إيه أكتر صفة بتجذبك في الشخص اللي قدامك وبتخليك تحترمه فوراً؟' },
  { id: 'nb4', category: 'bold', text: 'مين أكتر واحد في الشلة دي بيحب يبالغ في حكاياته بس بنعديله؟' },
  { id: 'nb5', category: 'bold', text: 'عمرك مثّلت إنك مبسوط لنجاح حد وأنت من جواك كنت حاسس بغيرة؟ احكي بصراحة.' },
  { id: 'nb6', category: 'bold', text: 'لو اتخيرت تمسح اسم شخص واحد من قايمة صحابك بدون ما يعرف، هتعمل كده ولا لأ؟' },
  { id: 'nb7', category: 'bold', text: 'إيه أكتر كذبة كبيرة قولت عليها سر عمرك ما حكيته لحد من الموجودين هنا؟' },
  { id: 'nb8', category: 'bold', text: 'مين في القعدة دي تدي له باسورد موبايلك وأنت مطمن؟ ومين مستحيل؟' },
  { id: 'nb9', category: 'bold', text: 'عمرك حبيت حد من طرف واحد فترة طويلة ومعترفتش ليه؟' },
  { id: 'nb10', category: 'bold', text: 'إيه أكتر حاجة ندمان إنك عملتها في علاقة قديمة وبتتمنى لو اعتذرت عنها؟' },
  { id: 'nb11', category: 'bold', text: 'مين أكتر حد في الشلة دي كلامه قاسي بس نيته طيبة؟' },
  { id: 'nb12', category: 'bold', text: 'لو عرفت إن صاحبك القريب بيكلم حد أنت معجب بيه، هتتصرف إزاي؟' },
  { id: 'nb13', category: 'bold', text: 'إيه الصفة اللي بتكرهها في الناس بس ساعات بتلاقي نفسك بتعملها؟' },
  { id: 'nb14', category: 'bold', text: 'مين أكتر شخص في الجلسة دي بيتغير طبعه لما يدخل في علاقة جديدة؟' },
  { id: 'nb15', category: 'bold', text: 'إيه أكتر مرة جرحت فيها حد قريب منك ومكنتش قاصد، أو كنت قاصد؟' },
  { id: 'nb16', category: 'bold', text: 'لو هتتجوز أو ترتبط بحد شبه شخصية واحدة من صحابك، هتختار شخصية مين؟' },
  { id: 'nb17', category: 'bold', text: 'إيه أكتر حاجة خايف إن صحابك يكتشفوا إنك بتعملها أو بتحس بيها؟' },
  { id: 'nb18', category: 'bold', text: 'مين في الغرفة دي لو حصلك مصيبة الساعة 4 الفجر هيكون أول رقم تتصل بيه؟' },
  { id: 'nb19', category: 'bold', text: 'عمرك استلفت فلوس أو حاجة من حد وعملت نفسك ناسي ترجعها؟' },
  { id: 'nb20', category: 'bold', text: 'إيه أكتر قرار أخدته بدافع العند وطلع أسوأ قرار في حياتك؟' },
  { id: 'nb21', category: 'bold', text: 'مين في الشلة دي شايف إنه يستاهل نجاح أو تقدير أكبر بكتير من اللي واخده؟' },
  { id: 'nb22', category: 'bold', text: 'لو جالك عرض شغل في بلد تانية بضعف مرتبك بس تسيب كل اللي هنا، هتسافر؟' },
  { id: 'nb23', category: 'bold', text: 'إيه أكتر حاجة في شكلك أو جسمك كانت مسببالك عقدة زمان وتصالحت معاها؟' },
  { id: 'nb24', category: 'bold', text: 'عمرك عملت أكونت فيك عشان تراقب حد أو تدخل في نقاش من غير ما حد يعرفك؟' },
  { id: 'nb25', category: 'bold', text: 'مين أكتر واحد في القعدة دي مستحيل يعترف إنه غلطان حتى لو الدليل قدامه؟' },
  { id: 'nb26', category: 'bold', text: 'لو جالك خبر إن حد من الماضي راجع حياتك تاني، مين أول اسم جه في بالك؟' },
  { id: 'nb27', category: 'bold', text: 'إيه أكتر جملة حد قالهالك وجعتك ولسه فاكراها لحد دلوقتي؟' },
  { id: 'nb28', category: 'bold', text: 'مين أكتر شخص في الغرفة دي تحس إنه عنده قلب أبيض بزيادة وبيتخدع بسهولة؟' },
  { id: 'nb29', category: 'bold', text: 'عمرك اتخانقت مع صاحبك عشان فلوس أو خروجية؟ ومين اللي صالح التاني؟' },
  { id: 'nb30', category: 'bold', text: 'إيه أكتر لحظة حسيت فيها إنك أناني بس عملتها عشان مصلحتك؟' },
  { id: 'nb31', category: 'bold', text: 'لو لازم تقول نسبة صراحتك النهارده في اللعبة من 10، هتدي نفسك كام؟' },
  { id: 'nb32', category: 'bold', text: 'مين في الشلة دي بيعمل نفسه جامد ومش فارق معاه بس هو بيتأثر بسرعة؟' },
  { id: 'nb33', category: 'bold', text: 'عمرك كدبت على أهلك كدبة كبيرة جداً ومحدش عرفها لحد النهارده؟ احكيها.' },
  { id: 'nb34', category: 'bold', text: 'إيه أكتر حاجة بتخليك تبعد عن الشخص وتقفل منه في ثانية واحدة؟' },
  { id: 'nb35', category: 'bold', text: 'مين في القعدة دي لو بقى مشهور هيغيّر نمرته وينسى الشلة كلها؟' },
  { id: 'nb36', category: 'bold', text: 'عمرك قرأت رسايل في موبايل حد من وراه؟ واكتشفت إيه؟' },
  { id: 'nb37', category: 'bold', text: 'لو مسموحلك تعرف إجابة صادقة 100% عن سؤال واحد من أي شخص هنا، هتسأل مين وإيه؟' },

  // سهرة نص الليل (37)
  { id: 'nm1', category: 'midnight', text: 'إيه أكتر حاجة بتفكر فيها قبل ما تنام لما النور يتطفي والبيت يهدى؟' },
  { id: 'nm2', category: 'midnight', text: 'مين الشخص اللي فات عليه وقت طويل من غير كلام بينكم ولسه بتفتكره بالخير؟' },
  { id: 'nm3', category: 'midnight', text: 'إيه أصعب فترة مريت بيها في حياتك وخرجت منها لوحدك من غير ما تحكي لحد؟' },
  { id: 'nm4', category: 'midnight', text: 'لو تقدر تقعد 10 دقايق مع نسختك وأنت عندك 10 سنين، هتطمنه وتقوله إيه؟' },
  { id: 'nm5', category: 'midnight', text: 'إيه الحاجة اللي نفسك تقولها لوالدك أو والدتك بس دايماً بتتكسف تقولها؟' },
  { id: 'nm6', category: 'midnight', text: 'إيه أكتر خوف جواك ومش بتحب تبينه قدام الناس عشان تفضل قوي؟' },
  { id: 'nm7', category: 'midnight', text: 'لو الحياة إدتك فرصة تعيش يوم واحد فات من عمرك تاني بنفس التفاصيل، هتختار أي يوم؟' },
  { id: 'nm8', category: 'midnight', text: 'إيه الدرس اللي الدنيا علمتهولك بالطريقة الصعبة ومش ممكن تنساه؟' },
  { id: 'nm9', category: 'midnight', text: 'إمتى آخر مرة حسيت فيها بفخر حقيقي بنفسك وحكيت لربنا شكراً من قلبك؟' },
  { id: 'nm10', category: 'midnight', text: 'لو تقدر تبعت رسالة مجهولة لشخص أذاك زمان، هتكتبله إيه في سطر واحد؟' },
  { id: 'nm11', category: 'midnight', text: 'إيه الحلم اللي كان نفسك تحققه زمان ولسه جواك شرارة بتقولك ممكن؟' },
  { id: 'nm12', category: 'midnight', text: 'مين أكتر شخص لو غاب عن حياتك فجأة هتحس إن يومك ناقص نصه؟' },
  { id: 'nm13', category: 'midnight', text: 'إيه الحاجة اللي بتعملها لما تبقى مخنوق ومش عايز تكلم ولا تسمع أي مخلوق؟' },
  { id: 'nm14', category: 'midnight', text: 'هل شايف إنك حالياً في المكان اللي كنت بتتمناه من 5 سنين ولا الدنيا ودتك سكة أحلى؟' },
  { id: 'nm15', category: 'midnight', text: 'إيه أكتر ذكرى دافية في طفولتك كل ما تفتكرها بتبتسم غصب عنك؟' },
  { id: 'nm16', category: 'midnight', text: 'لو تقدر تسامح نفسك على غلطة واحدة قديمة لسه بتجلد نفسك عليها، هتكون إيه؟' },
  { id: 'nm17', category: 'midnight', text: 'إيه الصفة اللي في صحابك هنا بتحسسك إنك محظوظ إنك عرفتهم؟' },
  { id: 'nm18', category: 'midnight', text: 'لو بكرة صحيت ولقيت كل مشاكلك الحالية اتحلت، إيه أول حاجة هتعملها؟' },
  { id: 'nm19', category: 'midnight', text: 'إيه أكتر دعوة بتدعيها لنفسك من قلبك لما بتكون سهران لوحدك؟' },
  { id: 'nm20', category: 'midnight', text: 'عمرك ضحيت بحاجة بتحبها عشان خاطر راحة شخص تاني من غير ما يعرف؟' },
  { id: 'nm21', category: 'midnight', text: 'إيه الحاجة البسيطة جداً اللي بتخلي يومك يبقى حلو مهما كان متعب؟' },
  { id: 'nm22', category: 'midnight', text: 'لو تقدر تعرف حاجة واحدة عن مستقبلك بعد 5 سنين، تحب تعرف إيه؟' },
  { id: 'nm23', category: 'midnight', text: 'إيه أكتر أغنية أو سورة أو صوت بيهدّي أعصابك لما الدنيا تضيق بيك؟' },
  { id: 'nm24', category: 'midnight', text: 'إيه الفرق بين شخصيتك قدام الناس وشخصيتك وأنت لوحدك في أوضتك؟' },
  { id: 'nm25', category: 'midnight', text: 'مين الشخص اللي تمنيت في يوم إنه يكلمك ويقولك "أنا آسف" ومقالهاش؟' },
  { id: 'nm26', category: 'midnight', text: 'إيه أكتر حاجة اتنازلت عنها زمان عشان ترضي ناس وبعدين اكتشفت إنك غلطت؟' },
  { id: 'nm27', category: 'midnight', text: 'لو هتوصف السنة اللي فاتت من حياتك بكلمة واحدة بس، هتقول إيه؟' },
  { id: 'nm28', category: 'midnight', text: 'إيه الحاجة اللي خدت منك طاقة ووقت أكبر بكتير من اللي تستاهله؟' },
  { id: 'nm29', category: 'midnight', text: 'إيه أكتر نصيحة سمعتها في حياتك فرقت معاك لما كبرت؟' },
  { id: 'nm30', category: 'midnight', text: 'لو قدامك شاشة بتعرض أجمل 3 لحظات في حياتك لحد دلوقتي، إيه هي؟' },
  { id: 'nm31', category: 'midnight', text: 'إيه أكتر حاجة محتاج تسمعها اليومين دول عشان تطمن؟' },
  { id: 'nm32', category: 'midnight', text: 'عمرك حسيت إنك غريب وسط ناس كتير بتضحك معاهم؟ حصل إمتى؟' },
  { id: 'nm33', category: 'midnight', text: 'إيه القرار اللي لو أخدته النهارده بالليل حياتك هتبدأ تتغير للأحسن بكرة؟' },
  { id: 'nm34', category: 'midnight', text: 'مين الشخص اللي نفسك تشكّره قدام الكل إنه وقف جنبك في وقت الشدة؟' },
  { id: 'nm35', category: 'midnight', text: 'إيه أكتر حاجة اتعلمتها عن الناس مؤخراً؟' },
  { id: 'nm36', category: 'midnight', text: 'لو دي آخر سهرة لينا السنة دي، تحب تفتكرها بإيه وتسيب رسالة إيه للشلة؟' },
  { id: 'nm37', category: 'midnight', text: 'قول اسم حد معانا في الغرفة دلوقتي وادّيله دعوة صادقة أو كلمة حلوة من قلبك.' },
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
