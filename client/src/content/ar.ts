export const ar = {
  appName: "طبّي",
  appTagline: "احجز موعدك الطبي بسهولة",
  nav: {
    home: "الرئيسية",
    doctors: "الأطباء",
    howItWorks: "كيف يعمل",
    cancelBooking: "إلغاء حجز",
    bookNow: "احجز موعدًا",
    login: "تسجيل الدخول",
    myAppointments: "حجوزاتي",
    adminDashboard: "لوحة التحكم",
    logout: "تسجيل الخروج",
    openMenu: "فتح القائمة",
    closeMenu: "إغلاق القائمة",
    accountMenu: "قائمة الحساب",
  },
  footer: {
    brandLine: "طبّي · احجز موعدك الطبي بسهولة",
    doctors: "الأطباء",
    lookup: "إلغاء حجز",
    login: "تسجيل الدخول",
    myAppointments: "حجوزاتي",
  },
  common: {
    loading: "جاري التحميل...",
    retry: "إعادة المحاولة",
    close: "إغلاق",
    backHome: "العودة للرئيسية",
    previous: "السابق",
    next: "التالي",
    paginationLabel: "التنقل بين الصفحات",
    pageLabel: "صفحة",
    requiredMark: "*",
    emptyDefaultTitle: "لا توجد نتائج",
    errorDefaultTitle: "حدث خطأ",
  },
  errors: {
    generic: "حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى",
    network: "تعذر الاتصال بالخادم، يرجى التحقق من الاتصال والمحاولة مرة أخرى",
    forbiddenTitle: "غير مصرح بالوصول",
    forbiddenMessage: "ليس لديك صلاحية للوصول إلى هذه الصفحة",
    notFoundTitle: "الصفحة غير موجودة",
    notFoundMessage: "الصفحة التي تبحث عنها غير متوفرة",
    slotTaken: "الموعد ده اتحجز قبل لحظات، اختر موعد تاني",
  },
  validation: {
    invalidPhone:
      "رقم الموبايل غير صحيح، يجب أن يبدأ بـ 010 أو 011 أو 012 أو 015 ويتكون من 11 رقماً",
    invalidName: "الاسم يجب أن يكون بين 3 و 60 حرفاً",
    invalidEmail: "البريد الإلكتروني غير صحيح",
    invalidPassword: "كلمة المرور يجب أن تكون 8 أحرف على الأقل",
  },
  pages: {
    placeholderBadge: "قريباً",
    placeholderNote: "سيتم بناء محتوى هذه الصفحة في المراحل القادمة.",
    home: {
      title: "الصفحة الرئيسية",
      description: "ابحث عن طبيب مناسب واحجز موعدك الطبي بسهولة.",
    },
    doctors: {
      title: "الأطباء المتاحون",
      description: "تصفح قائمة الأطباء حسب التخصص والمنطقة والتقييم.",
    },
    doctorBooking: {
      title: "تفاصيل الطبيب وحجز الموعد",
      description: "اختر اليوم والموعد المناسبين وأدخل بيانات الحجز.",
    },
    bookingConfirmation: {
      title: "تأكيد الحجز",
      description: "عرض تفاصيل الحجز المؤكد وكود المتابعة.",
    },
    lookup: {
      title: "الاستعلام عن حجز أو إلغاؤه",
      description: "ابحث عن حجزك باستخدام كود الحجز ورقم الموبايل.",
    },
    login: {
      title: "تسجيل الدخول",
      description: "ادخل إلى حسابك لمتابعة حجوزاتك بسهولة.",
    },
    register: {
      title: "إنشاء حساب جديد",
      description: "أنشئ حساب مريض لحفظ مواعيدك ومتابعتها.",
    },
    myAppointments: {
      title: "حجوزاتي",
      description: "عرض مواعيدك القادمة والسابقة وإدارتها.",
    },
    adminDoctors: {
      title: "إدارة الأطباء",
      description: "إضافة وتعديل وحذف الأطباء وجداولهم الأسبوعية.",
    },
    adminDoctorForm: {
      title: "بيانات الطبيب",
      description: "إضافة أو تعديل بيانات الطبيب وجدول العمل الأسبوعي.",
    },
    adminAppointments: {
      title: "إدارة المواعيد",
      description: "متابعة جميع المواعيد وتصفيتها وإدارتها.",
    },
  },
} as const;
