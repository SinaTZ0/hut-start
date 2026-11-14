import type { LibrarySeed } from "#/db/pages/library";

/*===== Office Files =====*/
// The files shown on an office's page rather than the forms page, grouped as on the forms page; the page names them by
// key in its document's `files`. Moved from the old subsites with their offices: the vice-presidencies', then the
// research units', then student affairs'.

export const officeFiles: LibrarySeed = [
  /*------ JCR reports (research-affairs) ------*/
  {
    key: "research-affairs-jcr",
    icon: "research",
    page: "office-research-affairs",
    title: { fa: "گزارش‌های JCR", en: "JCR reports" },
    groups: [
      {
        title: { fa: "گزارش‌های ۲۰۲۴", en: "2024" },
        documents: [
          {
            title: { fa: "JCR 2024، مجله‌ها به تفکیک موضوع", en: "JCR 2024, journals by category" },
            url: "https://edu.hut.ac.ir/documents/228119/18252083/JCR+2024+by+categories.xlsx/b09977ac-7876-72c4-d934-27c4f3e59934",
            format: "xlsx",
          },
          {
            title: { fa: "JCR 2024، میانه ضریب تأثیر (MIF)", en: "JCR 2024, median impact factor (MIF)" },
            url: "https://edu.hut.ac.ir/documents/228119/18252083/JCR_2024_MIF.xlsx/48e24724-daf0-e4d8-a55c-8191a9f9d8d6",
            format: "xlsx",
          },
        ],
      },
      {
        title: { fa: "گزارش‌های پنج سال اخیر", en: "The five years before" },
        documents: [
          {
            title: { fa: "JCR 2023، نخستین فهرست JIF", en: "JCR 2023, first JIF journal list" },
            url: "https://edu.hut.ac.ir/documents/228119/18252083/2023_First_JIF_Journal_List.xlsx/bdddfc9c-d660-4c99-3f89-e7e5243afc1b",
            format: "xlsx",
          },
          {
            title: { fa: "JCR 2023، مجله‌ها به تفکیک موضوع", en: "JCR 2023, journals by category" },
            url: "https://edu.hut.ac.ir/documents/228119/18252083/JCR+2023.xlsx/f5da2f5e-f7aa-63b0-723e-3f3f6445fb52",
            format: "xlsx",
          },
          {
            title: { fa: "JCR 2023، میانه ضریب تأثیر (MIF)", en: "JCR 2023, median impact factor (MIF)" },
            url: "https://edu.hut.ac.ir/documents/228119/18252083/MIF+2023.xlsx/7ef336fa-6e1e-0513-cbf0-3ee784a03ad0",
            format: "xlsx",
          },
          {
            title: { fa: "JCR 2022، مجله‌ها به تفکیک موضوع", en: "JCR 2022, journals by category" },
            url: "https://edu.hut.ac.ir/documents/228119/18252083/JCR+2022.xlsx/a0355c29-65c9-bc32-f2b0-44d218b0c4ca",
            format: "xlsx",
          },
          {
            title: { fa: "JCR 2022، میانه ضریب تأثیر (MIF)", en: "JCR 2022, median impact factor (MIF)" },
            url: "https://edu.hut.ac.ir/documents/228119/18252083/MIF2022.xlsx/373d4b45-8fff-420e-c526-931bf833f681",
            format: "xlsx",
          },
          {
            title: { fa: "JCR 2021، مجله‌ها به تفکیک موضوع", en: "JCR 2021, journals by category" },
            url: "https://edu.hut.ac.ir/documents/228119/18252083/JCR2021.xls/96484f5c-d15f-af0c-2efc-f44e9481863b",
            format: "xls",
          },
          {
            title: { fa: "JCR 2021، میانه ضریب تأثیر (MIF)", en: "JCR 2021, median impact factor (MIF)" },
            url: "https://edu.hut.ac.ir/documents/228119/18252083/MIF20211.xls/10226441-8925-4315-7b60-3c557120b7ff",
            format: "xls",
          },
          {
            title: { fa: "JCR 2020، مجله‌ها به تفکیک موضوع", en: "JCR 2020, journals by category" },
            url: "https://edu.hut.ac.ir/documents/228119/18252083/ALL-JCR2020-Categories.xls/8b15a66d-3f90-9d7b-14de-33cc35559c38",
            format: "xls",
          },
          {
            title: { fa: "JCR 2020، همه مجله‌ها", en: "JCR 2020, all journals" },
            url: "https://edu.hut.ac.ir/documents/228119/18252083/JCR-2020-.xls/87b97185-a8bb-fa47-ecdf-6cbe03f2c188",
            format: "xls",
          },
          {
            title: { fa: "JCR 2019، مجله‌ها به تفکیک موضوع", en: "JCR 2019, journals by category" },
            url: "https://edu.hut.ac.ir/documents/228119/18252083/JCR+2019-By+Categories.xlsx/b59d8218-5f2a-ebba-2375-88a49b07cff1",
            format: "xlsx",
          },
          {
            title: { fa: "JCR 2019، همه مجله‌ها", en: "JCR 2019, all journals" },
            url: "https://edu.hut.ac.ir/documents/228119/18252083/JCR-2019.xlsx/4fadd97d-3a1c-ad02-5e3e-c1d606f7b2db",
            format: "xlsx",
          },
        ],
      },
    ],
  },

  /*------ Documents (recruitment) ------*/
  {
    key: "recruitment-files",
    icon: "regulations",
    page: "office-recruitment",
    title: { fa: "مدارک", en: "Documents" },
    groups: [
      {
        title: { fa: "متقاضیان", en: "Applicants" },
        documents: [
          {
            title: { fa: "مدارک لازم برای متقاضیان جذب هیئت علمی", en: "What faculty applicants need to submit" },
            url: "https://jazb.hut.ac.ir/documents/79287/215395/MOSTANADAT96.pdf/62137e8c-044a-8bea-4b36-b96c9718f750",
            format: "pdf",
          },
        ],
      },
    ],
  },
  /*------ Publishing a book (press) ------*/
  {
    key: "press-files",
    icon: "guides",
    page: "office-press",
    title: { fa: "چاپ کتاب", en: "Publishing a book" },
    groups: [
      {
        title: { fa: "فرم‌ها", en: "Forms" },
        documents: [
          {
            title: { fa: "فرم پیشنهاد چاپ کتاب از سوی گروه", en: "Book proposal from a department" },
            url: "https://press.hut.ac.ir/documents/79149/219878/%D9%81%D8%B1%D9%85-%D9%BE%DB%8C%D8%B4%D9%86%D9%87%D8%A7%D8%AF-%DA%86%D8%A7%D9%BE-%DA%A9%D8%AA%D8%A7%D8%A8-%D8%AA%D9%88%D8%B3%D8%B7-%DA%AF%D8%B1%D9%88%D9%87.pdf/4102d1c1-8fb9-17df-f2eb-36e596768a45",
            format: "pdf",
          },
          {
            title: { fa: "فرم پیشنهاد چاپ کتاب از سوی متقاضی", en: "Book proposal from an author" },
            url: "https://press.hut.ac.ir/documents/79149/219878/%D9%81%D8%B1%D9%85-%D9%BE%DB%8C%D8%B4%D9%86%D9%87%D8%A7%D8%AF-%DA%86%D8%A7%D9%BE-%DA%A9%D8%AA%D8%A7%D8%A8-%D8%AA%D9%88%D8%B3%D8%B7-%D9%85%D8%AA%D9%82%D8%A7%D8%B6%DB%8C-.pdf/a4653a64-17e2-38a4-9919-e416120e01b9",
            format: "pdf",
          },
        ],
      },
      {
        title: { fa: "راهنما و آیین‌نامه", en: "Guides and rules" },
        documents: [
          {
            title: { fa: "روند چاپ کتاب", en: "How a book is published" },
            url: "https://press.hut.ac.ir/documents/79149/219878/%D9%85%D8%B1%D8%A7%D8%AD%D9%84+%DA%86%D8%A7%D9%BE+%DA%A9%D8%AA%D8%A7%D8%A8.pdf/d572cc73-79fe-03aa-687a-8826e4708b4d",
            format: "pdf",
          },
          {
            title: { fa: "مدارک لازم برای ارائه به شورای انتشارات", en: "What to submit to the publishing council" },
            url: "https://press.hut.ac.ir/documents/79149/219878/%D9%85%D8%AF%D8%A7%D8%B1%DA%A9-%D9%84%D8%A7%D8%B2%D9%85-%D8%AC%D9%87%D8%AA-%D8%A7%D8%B1%D8%A7%D8%A6%D9%87-%D8%A8%D9%87-%D8%B4%D9%88%D8%B1%D8%A7%DB%8C-%D8%A7%D9%86%D8%AA%D8%B4%D8%A7%D8%B1%D8%A7%D8%AA-%D8%AC%D9%87%D8%AA-%DA%86%D8%A7%D9%BE-%DA%A9%D8%AA%D8%A7%D8%A8.pdf/8b0cc162-b862-db3e-c186-16a53c06ff6c",
            format: "pdf",
          },
          {
            title: { fa: "آیین‌نامه اجرایی انتشارات", en: "The press's regulations" },
            url: "https://press.hut.ac.ir/documents/79149/0/%D8%A2%DB%8C%DB%8C%D9%86+%D9%86%D8%A7%D9%85%D9%87+%D8%A7%D8%AC%D8%B1%D8%A7%DB%8C%DB%8C+%D8%A7%D9%86%D8%AA%D8%B4%D8%A7%D8%B1%D8%A7%D8%AA.pdf/cf05bc93-348d-f869-3edf-6a3577979484",
            format: "pdf",
          },
        ],
      },
    ],
  },

  /*------ Guides (library) ------*/
  {
    key: "library-guides",
    icon: "guides",
    page: "office-library",
    title: { fa: "راهنماهای آموزشی", en: "Guides" },
    groups: [
      {
        title: { fa: "منابع کتابخانه", en: "The library's books" },
        documents: [
          {
            title: { fa: "راهنمای جست‌وجوی منابع", en: "Searching the catalogue" },
            url: "https://web.hut.ac.ir/documents/79181/445846/1%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C-%D8%AC%D8%B3%D8%AA%D8%AC%D9%88%DB%8C-%D9%85%D9%86%D8%A7%D8%A8%D8%B9.pdf/12189b21-6d6a-6cfe-821d-e43c4f69f53a",
            format: "pdf",
          },
          {
            title: { fa: "راهنمای رزرو منابع", en: "Reserving a book" },
            url: "https://web.hut.ac.ir/documents/79181/445846/2%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C-%D8%B1%D8%B2%D8%B1%D9%88-%D9%85%D9%86%D8%A7%D8%A8%D8%B9.pdf/48d42018-e26c-f1a1-07d7-87d3345c3cb2",
            format: "pdf",
          },
          {
            title: { fa: "راهنمای تمدید منابع", en: "Renewing a loan" },
            url: "https://library.hut.ac.ir/documents/79181/445846/3%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C-%D8%AA%D9%85%D8%AF%DB%8C%D8%AF-%D9%85%D9%86%D8%A7%D8%A8%D8%B9.pdf/1a537d0e-5e77-0cd5-97cd-0a1a4fb67662",
            format: "pdf",
          },
        ],
      },
      {
        title: { fa: "پایان‌نامه و مقاله", en: "Theses and papers" },
        documents: [
          {
            title: { fa: "راهنمای نگارش پایان‌نامه کارشناسی", en: "Writing a bachelor's thesis" },
            url: "https://library.hut.ac.ir/documents/79181/445846/%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C-%D9%86%DA%AF%D8%A7%D8%B1%D8%B4-%D9%BE%D8%A7%DB%8C%D8%A7%D9%86-%D9%86%D8%A7%D9%85%D9%87-%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C.pdf/d58c8fe4-c03d-e611-7a26-528ff6df7929",
            format: "pdf",
          },
          {
            title: { fa: "راهنمای نگارش پایان‌نامه کارشناسی ارشد", en: "Writing a master's thesis" },
            url: "https://library.hut.ac.ir/documents/79181/445846/%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C-%D9%86%DA%AF%D8%A7%D8%B1%D8%B4-%D9%BE%D8%A7%DB%8C%D8%A7%D9%86-%D9%86%D8%A7%D9%85%D9%87-%DA%A9%D8%A7%D8%B1%D8%B4%D9%86%D8%A7%D8%B3%DB%8C-%D8%A7%D8%B1%D8%B4%D8%AF.pdf/83b5a8e3-47a3-a81a-e2b1-bf8bdee7debb",
            format: "pdf",
          },
          {
            title: { fa: "راهنمای ثبت پایان‌نامه در ایرانداک", en: "Registering a thesis with IranDoc" },
            url: "https://library.hut.ac.ir/documents/79181/445846/%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C-%D8%AB%D8%A8%D8%AA-%D9%BE%D8%A7%DB%8C%D8%A7%D9%86-%D9%86%D8%A7%D9%85%D9%87-1.pdf/afb0c553-5381-ba8c-49e8-a41ac4849336",
            format: "pdf",
          },
          {
            title: { fa: "راهنمای جست‌وجو و دریافت مقاله‌های لاتین", en: "Finding and downloading papers in English" },
            url: "https://library.hut.ac.ir/documents/79181/445846/%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C-%D8%AF%D8%A7%D9%86%D9%84%D9%88%D8%AF-%D9%85%D9%82%D8%A7%D9%84%D8%A7%D8%AA-%D9%84%D8%A7%D8%AA%DB%8C%D9%86.pdf/cb1fca94-968a-e3f7-2faf-64ace051a581",
            format: "pdf",
          },
          {
            title: { fa: "راهنمای جست‌وجو و درخواست استاندارد", en: "Finding and requesting standards" },
            url: "https://library.hut.ac.ir/documents/79181/445846/%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C-%D8%AC%D8%B3%D8%AA%D8%AC%D9%88-%D9%88-%D8%AF%D8%B1%DB%8C%D8%A7%D9%81%D8%AA-%D8%A7%D8%B3%D8%AA%D8%A7%D9%86%D8%AF%D8%A7%D8%B1%D8%AF%D9%87%D8%A7.pdf/73e6cfb5-8087-d307-a40d-15f218b78e2f",
            format: "pdf",
          },
          {
            title: { fa: "راهنمای جست‌وجو در پایگاه سیویلیکا", en: "Searching Civilica" },
            url: "https://library.hut.ac.ir/documents/79181/445846/%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C-%D8%AF%D8%A7%D9%86%D9%84%D9%88%D8%AF-%D9%85%D9%82%D8%A7%D9%84%D9%87-%D8%A7%D8%B2-%D8%B3%DB%8C%D9%88%DB%8C%D9%84%DB%8C%DA%A9%D8%A7.pdf/b5e86856-7d83-55c6-e529-f3f9f33eeccb",
            format: "pdf",
          },
        ],
      },
    ],
  },

  /*------ Forms (industry) ------*/
  {
    key: "industry-forms",
    icon: "files",
    page: "office-industry",
    title: { fa: "فرم‌ها", en: "Forms" },
    groups: [
      {
        title: { fa: "استادان و دانشجویان", en: "Faculty and students" },
        documents: [
          {
            title: { fa: "فرصت مطالعاتی استادان در صنعت", en: "Faculty sabbatical in industry" },
            url: "https://industry.hut.ac.ir/documents/79167/216438/forsat-motaleat_sanat.pdf/b8481d6d-361a-b747-65a5-f2bc7f129cb8",
            format: "pdf",
          },
          {
            title: { fa: "فرم درخواست بازدید دانشجویی از صنعت", en: "Request for a student visit to industry" },
            url: "https://industry.hut.ac.ir/documents/79167/216438/%D9%81%D8%B1%D9%85-%D8%AF%D8%B1%D8%AE%D9%88%D8%A7%D8%B3%D8%AA-%D8%A8%D8%A7%D8%B2%D8%AF%DB%8C%D8%AF-%D8%AF%D8%A7%D9%86%D8%B4%D8%AC%D9%88-%D8%A7%D8%B2.pdf/5527ffe3-b9ce-48d9-0f74-b1d3145659f7",
            format: "pdf",
          },
        ],
      },
    ],
  },

  /*------ Booklet and forms (central-lab) ------*/
  {
    key: "central-lab-files",
    icon: "research",
    page: "office-central-lab",
    title: { fa: "دفترچه و فرم‌ها", en: "Booklet and forms" },
    groups: [
      {
        title: { fa: "درخواست خدمات", en: "Booking a test" },
        documents: [
          {
            title: { fa: "فرم درخواست استفاده از آزمایشگاه مرکزی، سطح A", en: "Request form, level A" },
            url: "https://lab.hut.ac.ir/documents/79174/281998/A+level.pdf/96d5c1f3-cf92-8b4e-79e1-9e63cb0f2311",
            format: "pdf",
          },
          {
            title: { fa: "فرم درخواست استفاده از آزمایشگاه مرکزی، سطح B", en: "Request form, level B" },
            url: "https://lab.hut.ac.ir/documents/79174/281998/Level+%28B%29.pdf/2f48a84c-d5f1-5ec2-4f9e-bb2ac5394842",
            format: "pdf",
          },
        ],
      },
      {
        title: { fa: "معرفی", en: "About the lab" },
        documents: [
          {
            title: { fa: "کتابچه معرفی آزمایشگاه مرکزی", en: "The central laboratory's booklet" },
            url: "https://lab.hut.ac.ir/documents/79174/0/ccccc.pdf/ba01931c-ce1c-88ef-e8a4-855f7cc96225",
            format: "pdf",
          },
        ],
      },
    ],
  },
  /*------ Guides and rules (welfare) ------*/
  {
    key: "welfare-files",
    icon: "guides",
    page: "office-welfare",
    title: { fa: "راهنماها و آیین‌نامه‌ها", en: "Guides and rules" },
    groups: [
      {
        title: { fa: "وام‌ها", en: "Loans" },
        documents: [
          {
            title: { fa: "راهنمای تشکیل پرونده اداره رفاه", en: "Opening your welfare file" },
            url: "https://web.hut.ac.ir/documents/227555/0/%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C%DB%8C+%D8%AA%D8%B4%DA%A9%DB%8C%D9%84+%D9%BE%D8%B1%D9%88%D9%86%D8%AF%D9%87+%D8%A7%D8%AF%D8%A7%D8%B1%D9%87+%D8%B1%D9%81%D8%A7%D9%87+.pdf/9c80e605-30f6-2bd0-5c62-b017b395b26f",
            format: "pdf",
          },
          {
            title: { fa: "راهنمای دریافت تسهیلات", en: "Getting a loan" },
            url: "https://student.hut.ac.ir/documents/227555/451345/%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C+%D8%AF%D8%B1%DB%8C%D8%A7%D9%81%D8%AA+%D8%AA%D8%B3%D9%87%DB%8C%D9%84%D8%A7%D8%AA.pdf/94af1e31-de19-6bcf-f56d-365c3344184c",
            format: "pdf",
          },
          {
            title: { fa: "برگه درخواست وام", en: "Loan application form" },
            url: "https://student.hut.ac.ir/documents/227555/451345/%D8%A8%D8%B1%DA%AF%D9%87+%D8%AF%D8%B1%D8%AE%D9%88%D8%A7%D8%B3%D8%AA+%D9%88%D8%A7%D9%85.pdf/792d35cc-9f82-81f3-433a-f98d6887f419",
            format: "pdf",
          },
          {
            title: { fa: "جدول انواع وام", en: "The kinds of loan" },
            url: "https://student.hut.ac.ir/documents/227555/451345/%D8%AC%D8%AF%D9%88%D9%84+%D8%A7%D9%86%D9%88%D8%A7%D8%B9+%D9%88%D8%A7%D9%85.pdf/0302cf6e-6971-18ee-0ccf-1efbcaa47644",
            format: "pdf",
          },
          {
            title: {
              fa: "بخشنامه وام‌های دانشجویی نیم‌سال اول ۱۴۰۴–۱۴۰۵",
              en: "Student loan circular, first semester 2025–26",
            },
            url: "https://web.hut.ac.ir/documents/227555/0/%D8%A8%D8%AE%D8%B4%D9%86%D8%A7%D9%85%D9%87+%D9%88%D8%A7%D9%85+%D9%87%D8%A7%D9%8A+%D8%AF%D8%A7%D9%86%D8%B4%D8%AC%D9%88%D9%8A%D9%8A+%D9%86%D9%8A%D9%85%D8%B3%D8%A7%D9%84+%D8%A7%D9%88%D9%84+%D8%B3%D8%A7%D9%84+%D8%AA%D8%AD%D8%B5%D9%8A%D9%84%D9%8A+1404-1405.pdf/63a4e8b4-5089-431b-c265-7ee4db1d5c0c",
            format: "pdf",
          },
          {
            title: { fa: "آیین‌نامه پرداخت و بازپرداخت وام", en: "Paying and repaying loans" },
            url: "https://student.hut.ac.ir/documents/227555/451345/%D8%A2%DB%8C%DB%8C%D9%86+%D9%86%D8%A7%D9%85%D9%87+%D9%BE%D8%B1%D8%AF%D8%A7%D8%AE%D8%AA+%D9%88+%D8%A8%D8%A7+%D9%BE%D8%B1%D8%AF%D8%A7%D8%AE%D8%AA+%D9%88%D8%A7%D9%85.pdf/98548b6a-6e77-5e7e-8a46-021267a8c99f",
            format: "pdf",
          },
          {
            title: { fa: "فرم سه‌برگی سند تعهدنامه دانشجویی", en: "Student undertaking (three-page form)" },
            url: "https://web.hut.ac.ir/documents/227555/0/%D9%81%D8%B1%D9%85+3%D8%A8%D8%B1%DA%AF%DB%8C+%D8%B3%D9%86%D8%AF+%D8%AA%D8%B9%D9%87%D8%AF%D9%86%D8%A7%D9%85%D9%87+%D8%AF%D8%A7%D9%86%D8%B4%D8%AC%D9%88%DB%8C%DB%8C.pdf/9f6be4fb-0365-6630-d14a-532cfccba1e8",
            format: "pdf",
          },
        ],
      },
      {
        title: { fa: "همیار دانشجو", en: "Student aid scheme" },
        documents: [
          {
            title: { fa: "راهنمای ثبت‌نام همیار دانشجو", en: "Signing up for the student aid scheme" },
            url: "https://web.hut.ac.ir/documents/227555/0/%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C+%D8%AB%D8%A8%D8%AA+%D9%86%D8%A7%D9%85+%D9%87%D9%85%DB%8C%D8%A7%D8%B1+%D8%AF%D8%A7%D9%86%D8%B4%D8%AC%D9%88+.pdf/bf511cd4-0cdb-f636-63f4-8f775554e184",
            format: "pdf",
          },
          {
            title: { fa: "شیوه‌نامه همیار دانشجو", en: "The student aid scheme's rules" },
            url: "https://web.hut.ac.ir/documents/227555/0/%D9%87%D9%85%DB%8C%D8%A7%D8%B1+%D8%AF%D8%A7%D9%86%D8%B4%D8%AC%D9%88.pdf/fa07e983-162a-c45c-6e2f-022760ac2e16",
            format: "pdf",
          },
        ],
      },
    ],
  },

  /*------ Guides and rules (dorms) ------*/
  {
    key: "dorms-files",
    icon: "guides",
    page: "office-dorms",
    title: { fa: "راهنماها و آیین‌نامه‌ها", en: "Guides and rules" },
    groups: [
      {
        title: { fa: "سامانه یکپارچه صندوق رفاه", en: "The welfare fund's system" },
        documents: [
          {
            title: { fa: "ورود و ثبت‌نام در سامانه یکپارچه صندوق رفاه", en: "Signing in and registering" },
            url: "https://student.hut.ac.ir/documents/227555/0/1677492397-11.pdf/88f89265-7ef1-368c-47dc-5ed8b0350569",
            format: "pdf",
          },
          {
            title: { fa: "ثبت اطلاعات در سامانه یکپارچه صندوق رفاه", en: "Entering your details" },
            url: "https://student.hut.ac.ir/documents/227555/0/1677492491-12.pdf/5f290ccc-af7d-6185-8167-6ab6d1133155",
            format: "pdf",
          },
          {
            title: {
              fa: "درخواست خوابگاه و پرداخت بدهی خوابگاه در سامانه",
              en: "Asking for a room and paying housing debts",
            },
            url: "https://student.hut.ac.ir/documents/227555/0/1677492679-14.pdf/8ed2cb3e-7cc3-3fe4-fded-77500d01de30",
            format: "pdf",
          },
        ],
      },
      {
        title: { fa: "خوابگاه‌ها", en: "The halls" },
        documents: [
          {
            title: {
              fa: "راهنمای ثبت درخواست خوابگاه (سامانه ستاره جهان‌گستر)",
              en: "Asking for a room (Setareh Jahangostar system)",
            },
            url: "https://student.hut.ac.ir/documents/227555/0/%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C+%D8%AF%D8%B1%D8%AE%D9%88%D8%A7%D8%B3%D8%AA+%D8%A7%D8%AA%D8%A7%D9%82.pdf/a7c20bbd-5a33-8955-09eb-383e52c05fb3",
            format: "pdf",
          },
          {
            title: { fa: "نشانی خوابگاه‌ها", en: "Where the halls are" },
            url: "https://web.hut.ac.ir/documents/227555/0/%D8%A2%D8%AF%D8%B1%D8%B3+%D8%AE%D9%88%D8%A7%D8%A8%DA%AF%D8%A7%D9%87.pdf/d231e930-e255-caca-77d4-070f56fb48b6",
            format: "pdf",
          },
          {
            title: { fa: "تعرفه سراهای دانشجویی", en: "Hall fees" },
            url: "https://web.hut.ac.ir/documents/227555/0/%D8%AA%D8%B9%D8%B1%D9%81%D9%87+%D8%B3%D8%B1%D8%A7%D9%87%D8%A7%DB%8C+.pdf/5eba84a0-1ef7-a764-403f-086d3760d6e9",
            format: "pdf",
          },
          {
            title: { fa: "آیین‌نامه تعهد خوابگاهی", en: "The residents' undertaking" },
            url: "https://web.hut.ac.ir/documents/227555/0/%D8%A2%DB%8C%DB%8C%D9%86+%D9%86%D8%A7%D9%85%D9%87+%D8%AA%D8%B9%D9%87%D8%AF+%D8%AE%D9%88%D8%A7%D8%A8%DA%AF%D8%A7%D9%87%DB%8C.pdf/b32637ab-f5e2-db83-f61f-8222da8c8496",
            format: "pdf",
          },
        ],
      },
    ],
  },

  /*------ Guide and prices (dining) ------*/
  {
    key: "dining-files",
    icon: "files",
    page: "office-dining",
    title: { fa: "راهنما و تعرفه‌ها", en: "Guide and prices" },
    groups: [
      {
        title: { fa: "رزرو و قیمت غذا", en: "Booking and prices" },
        documents: [
          {
            title: { fa: "راهنمای سامانه تغذیه", en: "Using the dining system" },
            url: "https://web.hut.ac.ir/documents/227555/0/%D8%A2%D9%85%D9%88%D8%B2%D8%B4+%D9%BE%D9%86%D9%84+%D8%AF%D8%A7%D9%86%D8%B4%D8%AC%D9%88+%D9%86%D8%B1%D9%85+%D8%A7%D9%81%D8%B2%D8%A7%D8%B1+%D8%B3%D8%AA%D8%A7%D8%B1%D9%87.pdf/5a7f5a03-1a3f-b404-ccf9-37c6bdad1600",
            format: "pdf",
          },
          {
            title: { fa: "قیمت غذای مصوب وزارت علوم", en: "Meal prices set by the ministry" },
            url: "https://web.hut.ac.ir/documents/227555/0/%D9%82%DB%8C%D9%85%D8%AA+%D8%BA%D8%B0%D8%A7.pdf/ea13792c-ca19-6cb5-64f5-6141f680575a",
            format: "pdf",
          },
          {
            title: { fa: "بخشنامه قیمت غذا", en: "Meal price circular" },
            url: "https://web.hut.ac.ir/documents/227555/0/%D9%BE%D9%8A%D9%88%D8%B3%D8%AA-%D8%A8%D8%AE%D8%B4%D9%86%D8%A7%D9%85%D9%87+%D9%82%D9%8A%D9%85%D8%AA+%D8%BA%D8%B0%D8%A7-%D8%B3%D8%A7%D9%84+%D8%AA%D8%AD.pdf/152d257b-bc21-748e-996b-5afdf3ae984a",
            format: "pdf",
          },
        ],
      },
    ],
  },

  /*------ Rules and procedures (discipline) ------*/
  {
    key: "discipline-files",
    icon: "regulations",
    page: "office-discipline",
    title: { fa: "قوانین و شیوه‌نامه‌ها", en: "Rules and procedures" },
    groups: [
      {
        title: { fa: "قوانین انضباطی", en: "The disciplinary rules" },
        documents: [
          {
            title: { fa: "آشنایی دانشجویان با قوانین انضباطی", en: "The disciplinary rules for students" },
            url: "https://student.hut.ac.ir/documents/227555/0/%D8%B4%DB%8C%D9%88%D9%87+%D9%86%D8%A7%D9%85%D9%87+%D8%A7%D9%86%D8%B6%D8%A8%D8%A7%D8%B7%DB%8C+%D8%B4%D9%87%D8%B1%DB%8C%D9%88%D8%B1+1403.pdf/e53e6fb2-07b8-efc7-0268-37dbb1034cc3",
            format: "pdf",
          },
          {
            title: { fa: "آیین‌نامه انضباطی دانشجویان", en: "Student disciplinary regulations" },
            url: "https://student.hut.ac.ir/documents/227555/451259/%D9%85%D8%AA%D9%86+%DA%A9%D8%AA%D8%A7%D8%A8%DA%86%D9%87+%D8%A2%DB%8C%DB%8C%D9%86+%D9%86%D8%A7%D9%85%D9%87-+%D8%B3%D9%86%D8%AF+%D8%A8%D8%A7%D9%84%D8%A7%D8%AF%D8%B3%D8%AA%DB%8C.pdf/57fa7684-f487-fa07-798b-7fa9ee9a176e",
            format: "pdf",
          },
          {
            title: { fa: "شیوه‌نامه انضباطی", en: "Disciplinary procedure" },
            url: "https://student.hut.ac.ir/documents/227555/5166869/document.pdf/1b601476-677c-5e4f-212e-18b642b43b08",
            format: "pdf",
          },
          {
            title: { fa: "فلوچارت کلی رسیدگی به پرونده", en: "How a case is handled (flowchart)" },
            url: "https://web.hut.ac.ir/documents/227555/451259/%D9%81%D9%84%D9%88%DA%86%D8%A7%D8%B1%D8%AA+%DA%A9%D9%84%DB%8C+%D8%B1%D8%B3%DB%8C%D8%AF%DA%AF%DB%8C+%D8%A8%D9%87+%D9%BE%D8%B1%D9%88%D9%86%D8%AF%D9%87.pdf/fc9affaa-58e1-e0da-66f6-32dfc8b61382",
            format: "pdf",
          },
        ],
      },
    ],
  },
];
