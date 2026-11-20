# Page Links

<!-- Built by `pnpm page-links` (src/lib/page-links/); don't edit it by hand. `page-links.test.ts` fails when it
     falls behind the code. -->

Where the site lists or names its pages, so a change to one (a new page beside its siblings, a rename, a move, a
removal) reaches every place that shows it. It's built from the code and the pages' documents, never kept by hand,
so it can't fall behind them.

- **A list that reads the registry shows a new page on its own.** Nothing to do but check it.
- **A place kept by hand shows only what someone put there:** the menu, the footer, code that names a page by its
  id, and the links in the pages' documents. A new page is on none of them; add it where it belongs beside its
  siblings, and a renamed or removed page's links change with it.
- **A text that counts a group's pages** («هشت گروه») is wrong by one after a new page or a removal.

The documents here are their `initial`s. The admin edits the saved ones, which can differ: `page-doc links
<page-id>` in the studio's box reads the live ones (`tools/agent-supervisor/box/tools/page-doc.mts`), and
`linksOf` in `src/lib/page-links/page-links.ts` gives the same for code.

## Lists That Read the Registry

- **Every `section` page:** `src/routes/contact/contact.tsx`
- **Every `department` page:** `src/components/shared/department-grid/department-grid.tsx`, `src/lib/university/navigation.ts`, `src/routes/departments/components/department-shelves.tsx`, `src/routes/home/components/glance.tsx`, each department page's own route slice (16 files)
- **Every `department-labs` page:** `src/routes/sitemap_page/sitemap-page.tsx`
- **Every `office` page:** `src/routes/contact/contact.tsx`
- **Every page:** `src/routes/sitemap/sitemap.ts`

## Places Kept by Hand

### The Menu and the Footer

In `src/lib/university/navigation.ts` (`NAV_SECTIONS`, `FOOTER_LINKS`). The menu's departments are the registry's. The `/sitemap`
page shows the menu and the footer, so it follows them.

- **the menu: University → About:** `about`, `departments`, `office-president`, `office-international`
- **the menu: University → Leadership:** `office-president`, `office-vp-education`, `office-vp-student-affairs`, `office-vp-admin`
- **the menu: University → Contact:** `contact`, `phonebook`, `office-public-relations`, `news`, `office-recruitment`
- **the menu: Education → Academic affairs:** `office-academic-services`, `office-graduate`, `office-alumni-affairs`, `calendar`
- **the menu: Education → Continuing and online education:** `office-online-learning`, `office-continuing-education`
- **the menu: Research and technology → Research:** `office-research-affairs`, `office-press`, `office-library`
- **the menu: Research and technology → Technology and industry:** `office-incubator`, `office-industry`, `office-central-lab`, `research`
- **the menu: Student life → Welfare:** `office-welfare`, `office-dorms`, `office-dining`, `office-sports`
- **the menu: Student life → Culture:** `office-clubs`, `office-associations`, `office-organizations`, `publications`
- **the menu: Student life → Support:** `consultation`, `office-discipline`, `office-shahed`
- **the footer:** `sitemap`, `contact`, `phonebook`, `feedback`, `privacy`, `alumni`, `office-recruitment`

### Code

A line that names a page by its id (`pageLink`, `pageHref`, `page`), other than a page naming itself.

- **`src/components/shared/submission-receipt/submission-receipt.tsx:108`:** `track`
- **`src/lib/university/services.ts:113`:** `new-students`
- **`src/lib/university/services.ts:148`:** `office-dorms`
- **`src/lib/university/services.ts:159`:** `office-welfare`
- **`src/lib/university/services.ts:196`:** `consultation`
- **`src/lib/university/services.ts:207`:** `office-vp-student-affairs`
- **`src/lib/university/services.ts:218`:** `documents`
- **`src/lib/university/services.ts:229`:** `payments`
- **`src/lib/university/services.ts:265`:** `departments`
- **`src/routes/contact/contact.tsx:112`:** `about`

### Page Documents

Each list of links in a page's document (`src/content/<page-id>.ts`), at its path in the document's JSON.

- **the about page's document: lead.links «معرفی»:** `departments`, `office-president`, `office-international`
- **the about page's document: groups[0].links «مدیریت»:** `office-president`, `office-vp-education`, `office-vp-student-affairs`, `office-vp-admin`
- **the about page's document: groups[1].links «ارتباط»:** `contact`, `phonebook`, `office-public-relations`, `news`, `office-recruitment`
- **the alumni page's document: sections[0].links «مدارک و خدمات»:** `office-alumni-affairs`, `documents`
- **the alumni page's document: sections[1].links «در ارتباط بمانید»:** `office-graduate`
- **the campus-life page's document: lead.links «رفاه»:** `office-welfare`, `office-dorms`, `office-dining`, `office-sports`
- **the campus-life page's document: groups[0].links «فرهنگی»:** `office-clubs`, `office-associations`, `office-organizations`, `publications`
- **the campus-life page's document: groups[1].links «پشتیبانی»:** `consultation`, `office-discipline`, `office-shahed`
- **the contact page's document: write «تماس با ما»:** `feedback`, `consultation`, `phonebook`
- **the education page's document: groups[0].links «امور آموزشی»:** `office-academic-services`, `office-graduate`, `office-alumni-affairs`, `calendar`
- **the education page's document: groups[1].links «آموزش آزاد و مجازی»:** `office-online-learning`, `office-continuing-education`
- **the home page's document: units.items «واحدهای پژوهش و فناوری»:** `office-industry`, `office-central-lab`
- **the home page's document: welcome.help «به جمع ما خوش آمدید»:** `feedback`, `consultation`
- **the new-students page's document: steps «نودانشجویان»:** `office-alumni-affairs`, `office-dorms`, `office-welfare`, `office-dining`, `calendar`, `consultation`, `contact`
- **the office-academic-services page's document: tools.links «سامانه‌ها و پیوندها»:** `calendar`
- **the office-research-affairs page's document: tools.systems «سامانه‌ها و پیوندها»:** `documents`
- **the office-research-affairs page's document: lists[0].items «زیرمجموعه‌ها»:** `office-library`, `office-industry`, `office-central-lab`, `office-press`
- **the office-vp-education page's document: lists[0].items «اداره‌ها و مدیریت‌ها»:** `office-academic-services`, `office-graduate`, `office-alumni-affairs`, `office-research-affairs`, `new-students`
- **the office-vp-student-affairs page's document: lists[0].items «امور دانشجویی»:** `office-welfare`, `office-dorms`, `office-dining`, `office-discipline`, `consultation`
- **the office-vp-student-affairs page's document: lists[1].items «امور فرهنگی و ورزش»:** `office-associations`, `office-clubs`, `office-organizations`, `office-sports`
- **the research page's document: groups[0].links «پژوهش»:** `office-research-affairs`, `office-press`, `office-library`
- **the research page's document: groups[1].links «فناوری و صنعت»:** `office-incubator`, `office-industry`, `office-central-lab`

## Texts That Count Pages

- **the departments page's document: lede.fa** (`src/content/departments.ts`) says 8 `department` pages: «هشت گروه آموزشی دانشگاه، هر کدام با گرایش‌ها، اعضای هیئت علمی و آزمایشگاه‌هایش.»
- **the departments page's document: lede.en** (`src/content/departments.ts`) says 8 `department` pages: «The university's eight departments, each with its programmes, faculty and labs.»
- **the education page's document: lede.fa** (`src/content/education.ts`) says 8 `department` pages: «هشت گروه آموزشی، دوره‌های کارشناسی و کارشناسی ارشد و آموزش‌های آزاد؛ کارهای تحصیلی شما از اینجا شروع می‌شود.»
- **the education page's document: lede.en** (`src/content/education.ts`) says 8 `department` pages: «Eight departments, bachelor's and master's programmes, and open courses: your studies start here.»
- **the home page's document: glance.mission.fa** (`src/content/home.ts`) says 8 `department` pages: «دانشگاهی دولتی و مهندسی‌محور در دامنه الوند که در هشت گروه آموزشی، دانشجو تربیت می‌کند و با صنعت استان همکاری دارد.»
- **the home page's document: glance.mission.en** (`src/content/home.ts`) says 8 `department` pages: «A public engineering university on the slopes of Mount Alvand, teaching in eight departments and working with the province's industry.»
- **the message `section_education_lede`** (`messages/fa.json`) says 8 `department` pages: «هشت گروه آموزشی، دوره‌های کارشناسی و کارشناسی ارشد و آموزش‌های آزاد؛ کارهای تحصیلی شما از اینجا شروع می‌شود.»
- **the message `departments_lede`** (`messages/fa.json`) says 8 `department` pages: «هشت گروه آموزشی دانشگاه، هر کدام با گرایش‌ها، اعضای هیئت علمی و آزمایشگاه‌هایش.»
- **the message `section_education_lede`** (`messages/en.json`) says 8 `department` pages: «Eight departments, bachelor's and master's programmes, and open courses: your studies start here.»
- **the message `departments_lede`** (`messages/en.json`) says 8 `department` pages: «The university's eight departments, each with its programmes, faculty and labs.»
