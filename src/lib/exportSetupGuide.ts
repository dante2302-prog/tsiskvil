import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, BorderStyle, AlignmentType } from 'docx';
import { saveAs } from 'file-saver';

export const exportSetupGuide = async () => {
  const doc = new Document({
    sections: [{
      properties: {},
      children: [
        // Title
        new Paragraph({
          children: [
            new TextRun({
              text: "სისტემის საწყისი კონფიგურაციის სახელმძღვანელო",
              bold: true,
              size: 48,
              color: "2563EB"
            })
          ],
          heading: HeadingLevel.TITLE,
          alignment: AlignmentType.CENTER,
          spacing: { after: 400 }
        }),

        // Step 1
        new Paragraph({
          children: [new TextRun({ text: "1️⃣ პირველი რეგისტრაცია (Admin)", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({
          children: [new TextRun({ text: "მისამართი: /auth", italics: true })]
        }),
        new Paragraph({
          children: [new TextRun({ text: "• პირველი დარეგისტრირებული მომხმარებელი ავტომატურად იღებს Admin როლს" })]
        }),
        new Paragraph({
          children: [new TextRun({ text: "• შეიყვანეთ ელ-ფოსტა, სახელი და პაროლი" })]
        }),
        new Paragraph({
          children: [new TextRun({ text: "• სისტემა ავტომატურად მიანიჭებს ადმინისტრატორის უფლებებს" })]
        }),

        // Step 2
        new Paragraph({
          children: [new TextRun({ text: "2️⃣ კომპანიის პარამეტრები", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({
          children: [new TextRun({ text: "მისამართი: /system → კომპანიის პარამეტრები", italics: true })]
        }),
        new Paragraph({
          children: [new TextRun({ text: "შეავსეთ:", bold: true })]
        }),
        new Paragraph({ children: [new TextRun({ text: "• კომპანიის სახელი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• საიდენტიფიკაციო კოდი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• იურიდიული და ფაქტობრივი მისამართი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ელ-ფოსტა და ტელეფონი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• საკონტაქტო პირი" })] }),

        // Step 3
        new Paragraph({
          children: [new TextRun({ text: "3️⃣ ორგანიზაციული სტრუქტურა", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({
          children: [new TextRun({ text: "მისამართი: /organization → ორგანიზაციული სტრუქტურა", italics: true })]
        }),
        new Paragraph({
          children: [new TextRun({ text: "შექმენით დეპარტამენტები:", bold: true })]
        }),
        new Paragraph({ children: [new TextRun({ text: "• დეპარტამენტის სახელი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• მშობელი დეპარტამენტი (იერარქიისთვის)" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ბიუჯეტი (არასავალდებულო)" })] }),
        new Paragraph({ children: [new TextRun({ text: "• თანამშრომლების ლიმიტი (არასავალდებულო)" })] }),
        new Paragraph({ children: [new TextRun({ text: "• აღწერა" })] }),
        new Paragraph({
          children: [new TextRun({ text: "იერარქიის მაგალითი:", bold: true })]
        }),
        new Paragraph({ children: [new TextRun({ text: "კომპანია" })] }),
        new Paragraph({ children: [new TextRun({ text: "  ├── ადმინისტრაცია" })] }),
        new Paragraph({ children: [new TextRun({ text: "  ├── ფინანსები" })] }),
        new Paragraph({ children: [new TextRun({ text: "  ├── HR" })] }),
        new Paragraph({ children: [new TextRun({ text: "  ├── IT (დეველოპმენტი, ინფრასტრუქტურა)" })] }),
        new Paragraph({ children: [new TextRun({ text: "  ├── მარკეტინგი" })] }),
        new Paragraph({ children: [new TextRun({ text: "  └── ლოგისტიკა" })] }),

        // Step 4
        new Paragraph({
          children: [new TextRun({ text: "4️⃣ პოზიციების შექმნა", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({
          children: [new TextRun({ text: "მისამართი: /organization → ორგანიზაციული სტრუქტურა → პოზიციები", italics: true })]
        }),
        new Paragraph({
          children: [new TextRun({ text: "თითოეული დეპარტამენტისთვის შექმენით პოზიციები:", bold: true })]
        }),
        new Paragraph({ children: [new TextRun({ text: "• პოზიციის სახელი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• დეპარტამენტი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• დონე (Junior, Middle, Senior, Lead, Manager, Director)" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ხელფასის დიაპაზონი (მინ/მაქს)" })] }),

        // Step 5
        new Paragraph({
          children: [new TextRun({ text: "5️⃣ გრაფიკის შაბლონები", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({
          children: [new TextRun({ text: "მისამართი: /system → გრაფიკის შაბლონები", italics: true })]
        }),
        new Paragraph({
          children: [new TextRun({ text: "შექმენით სამუშაო გრაფიკის შაბლონები:", bold: true })]
        }),
        new Paragraph({ children: [new TextRun({ text: "• ფიქსირებული 1: 09:00-18:00, ორშ-პარ" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ფიქსირებული 2: 10:00-19:00, ორშ-პარ" })] }),
        new Paragraph({ children: [new TextRun({ text: "• საათობრივი: მოქნილი საათები" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ცვლაში: დღის/ღამის ცვლა" })] }),
        new Paragraph({
          children: [new TextRun({ text: "თითოეული შაბლონისთვის მიუთითეთ:", bold: true })]
        }),
        new Paragraph({ children: [new TextRun({ text: "• შაბლონის სახელი და ტიპი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• დაწყების/დასრულების დრო" })] }),
        new Paragraph({ children: [new TextRun({ text: "• შესვენების დაწყება/დასრულება" })] }),
        new Paragraph({ children: [new TextRun({ text: "• შესვენების ხანგრძლივობა (წუთები)" })] }),

        // Step 6
        new Paragraph({
          children: [new TextRun({ text: "6️⃣ შვებულების ტიპები", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({
          children: [new TextRun({ text: "მისამართი: /system → შვებულების ტიპები", italics: true })]
        }),
        new Paragraph({
          children: [new TextRun({ text: "შექმენით შვებულების კატეგორიები:", bold: true })]
        }),
        new Paragraph({ children: [new TextRun({ text: "• წლიური შვებულება - 24 დღე (ანაზღაურებადი)" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ავადმყოფობის შვებულება - 30 დღე (ანაზღაურებადი)" })] }),
        new Paragraph({ children: [new TextRun({ text: "• დეკრეტული შვებულება - 183 დღე (ანაზღაურებადი)" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ანაზღაურების გარეშე - 15 დღე" })] }),
        new Paragraph({ children: [new TextRun({ text: "• სასწავლო შვებულება - 30 დღე (ანაზღაურების გარეშე)" })] }),

        // Step 7
        new Paragraph({
          children: [new TextRun({ text: "7️⃣ როლები და უფლებები", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({
          children: [new TextRun({ text: "მისამართი: /system → როლების მართვა", italics: true })]
        }),
        new Paragraph({
          children: [new TextRun({ text: "სისტემური როლები:", bold: true })]
        }),
        new Paragraph({ children: [new TextRun({ text: "• Admin - სრული წვდომა" })] }),
        new Paragraph({ children: [new TextRun({ text: "• HR Manager - HR ფუნქციები" })] }),
        new Paragraph({ children: [new TextRun({ text: "• Department Manager - დეპარტამენტის მართვა" })] }),
        new Paragraph({ children: [new TextRun({ text: "• Employee - ძირითადი ფუნქციები" })] }),

        // Step 8
        new Paragraph({
          children: [new TextRun({ text: "8️⃣ თანამშრომლების რეგისტრაცია", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({
          children: [new TextRun({ text: "მისამართი: /employees → თანამშრომლის დამატება", italics: true })]
        }),
        new Paragraph({
          children: [new TextRun({ text: "რეგისტრაციისას მიუთითეთ:", bold: true })]
        }),
        new Paragraph({ children: [new TextRun({ text: "პირადი ინფორმაცია:", bold: true })] }),
        new Paragraph({ children: [new TextRun({ text: "• სახელი, გვარი, პირადი ნომერი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• დაბადების თარიღი, სქესი, მოქალაქეობა" })] }),
        new Paragraph({ children: [new TextRun({ text: "სამსახურებრივი ინფორმაცია:", bold: true })] }),
        new Paragraph({ children: [new TextRun({ text: "• დეპარტამენტი, პოზიცია, გრაფიკი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ხელმძღვანელი, ხელფასი" })] }),

        // Step 9 - Advertisements
        new Paragraph({
          children: [new TextRun({ text: "9️⃣ რეკლამების მართვა", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({
          children: [new TextRun({ text: "მისამართი: /system → რეკლამების მართვა", italics: true })]
        }),
        new Paragraph({
          children: [new TextRun({ text: "შექმენით რეკლამები და პრომოები:", bold: true })]
        }),
        new Paragraph({ children: [new TextRun({ text: "• შიდა პრომოები - კომპანიის სიახლეები თანამშრომლებისთვის" })] }),
        new Paragraph({ children: [new TextRun({ text: "• გარე რეკლამები - პარტნიორების/სპონსორების რეკლამები" })] }),
        new Paragraph({
          children: [new TextRun({ text: "განთავსების ადგილები:", bold: true })]
        }),
        new Paragraph({ children: [new TextRun({ text: "• Dashboard - მთავარ გვერდზე ბანერის სახით" })] }),
        new Paragraph({ children: [new TextRun({ text: "• Sidebar - გვერდითა პანელში მცირე ბანერად" })] }),
        new Paragraph({ children: [new TextRun({ text: "• Popup - ამომხტარი მოდალი შესვლისას" })] }),
        new Paragraph({
          children: [new TextRun({ text: "პარამეტრები:", bold: true })]
        }),
        new Paragraph({ children: [new TextRun({ text: "• დაწყების/დასრულების თარიღი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• პრიორიტეტი (1-10)" })] }),
        new Paragraph({ children: [new TextRun({ text: "• სამიზნე როლები (ყველა/კონკრეტული როლები)" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ბმული და სურათი" })] }),

        // Step 10 - Branches
        new Paragraph({
          children: [new TextRun({ text: "🔟 ფილიალები (Branches)", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({ children: [new TextRun({ text: "მისამართი: /branch-management", italics: true })] }),
        new Paragraph({ children: [new TextRun({ text: "• ფილიალის სახელი, კოდი, მისამართი, ტელეფონი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• გეოლოკაცია და დაშვებული რადიუსი მობილური დასწრებისთვის" })] }),
        new Paragraph({ children: [new TextRun({ text: "• თითოეულ თანამშრომელს მიანიჭეთ ფილიალი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ფილიალის ფილტრი მუშაობს პერსონალში, დასწრებაში, ხელფასებში და რეპორტებში" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ფილიალებს შორის გადაყვანა: /branch-transfers" })] }),
        new Paragraph({ children: [new TextRun({ text: "• მართვის უფლება: Admin და HR Manager" })] }),

        // Step 11 - Attendance
        new Paragraph({
          children: [new TextRun({ text: "1️⃣1️⃣ დასწრება და სამუშაო დრო", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({ children: [new TextRun({ text: "მისამართი: /attendance, /mobile-attendance, /work-time-tracking", italics: true })] }),
        new Paragraph({ children: [new TextRun({ text: "• მობილური დასწრება GPS-ით — ფილიალი ფიქსირდება ავტომატურად" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ტურნიკეტის სინქრონიზაცია" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ყოველთვიური დადასტურება: თანამშრომელი 3 რიცხვში ადასტურებს გასული თვის საათებს" })] }),
        new Paragraph({ children: [new TextRun({ text: "• რეპორტი გრაფიკის გარეშე დაფიქსირებულ შემოსვლებზე: /attendance-without-schedule" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ზეგანაკვეთური რეგისტრირდება მხოლოდ ფაქტობრივ დასწრებასთან დამთხვევისას (±15 წთ)" })] }),

        // Step 12 - Payroll
        new Paragraph({
          children: [new TextRun({ text: "1️⃣2️⃣ ხელფასები და ფინანსები", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({ children: [new TextRun({ text: "მისამართი: /payroll, /finance, /pension-payments", italics: true })] }),
        new Paragraph({ children: [new TextRun({ text: "• ყოველთვიური დარიცხვის ავტომატური გაშვება ფილიალის ჭრილში" })] }),
        new Paragraph({ children: [new TextRun({ text: "• რეტროაქტიული ანაზღაურება — დანიშვნამდე პერიოდის ასახვა" })] }),
        new Paragraph({ children: [new TextRun({ text: "• საპენსიო რეჟიმის გადამრთველი თანამშრომელზე" })] }),
        new Paragraph({ children: [new TextRun({ text: "• pensions.ge და RS.ge ექსპორტები" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ხელფასების ბენჩმარკინგი: /salary-benchmarking (p25/p50/p75, შენარჩუნების რისკი)" })] }),

        // Step 13 - Contracts
        new Paragraph({
          children: [new TextRun({ text: "1️⃣3️⃣ ხელშეკრულებები და დოკუმენტები", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({ children: [new TextRun({ text: "მისამართი: /contract-templates, /documents, /ai-documents", italics: true })] }),
        new Paragraph({ children: [new TextRun({ text: "• ხელშეკრულების ავტომატური გენერაცია შაბლონიდან" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ელექტრონული ხელმოწერა Signify-ით" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ვადის გასვლის შეტყობინება HR-ს 60/30/15/7 დღით ადრე" })] }),
        new Paragraph({ children: [new TextRun({ text: "• განახლების სტატუსი ჩანს /compliance-dashboard-ზე" })] }),

        // Step 14 - Integrations
        new Paragraph({
          children: [new TextRun({ text: "1️⃣4️⃣ ინტეგრაციები", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({ children: [new TextRun({ text: "მისამართი: /settings → ინტეგრაციები", italics: true })] }),
        new Paragraph({ children: [new TextRun({ text: "• Google Drive — „Google-ით დაკავშირება\" ღილაკი; ფაილები ინახება საქაღალდეში TalentOS დოკუმენტები → თანამშრომლის სახელი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• Signify — ელექტრონული ხელმოწერა" })] }),
        new Paragraph({ children: [new TextRun({ text: "• CloudSMS — დაგვიანების და შეტყობინებების SMS" })] }),
        new Paragraph({ children: [new TextRun({ text: "• Google Calendar (ICS) ექსპორტი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• jobs.ge / hr.ge — ვაკანსიების გამოქვეყნება" })] }),

        // Step 15 - Travel
        new Paragraph({
          children: [new TextRun({ text: "1️⃣5️⃣ მივლინებები და Travel Desk", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({ children: [new TextRun({ text: "მისამართი: /business-trip-requests, /travel-desk", italics: true })] }),
        new Paragraph({ children: [new TextRun({ text: "• მოთხოვნა და დამტკიცება: Admin, HR ან პირდაპირი ხელმძღვანელი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• დღიური ულუფები (per diem) და პოლიტიკის ლიმიტები" })] }),
        new Paragraph({ children: [new TextRun({ text: "• სასტუმროების ძიება რეალურ დროში და დაჯავშნა" })] }),
        new Paragraph({ children: [new TextRun({ text: "• GlobalCell eSIM-ის მოთხოვნა" })] }),

        // Step 16 - Manager
        new Paragraph({
          children: [new TextRun({ text: "1️⃣6️⃣ ხელმძღვანელის პანელი", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({ children: [new TextRun({ text: "მისამართი: /manager-dashboard, /manager-headcount", italics: true })] }),
        new Paragraph({ children: [new TextRun({ text: "• დაქვემდებარებულთა სია, გრაფიკები და შვებულებები" })] }),
        new Paragraph({ children: [new TextRun({ text: "• საშტატო ლიმიტები და დაკავებული პოზიციები" })] }),
        new Paragraph({ children: [new TextRun({ text: "• დამტკიცებული შვებულების რედაქტირება დაბლოკილია" })] }),

        // Step 17 - HR Tools
        new Paragraph({
          children: [new TextRun({ text: "1️⃣7️⃣ HR ინსტრუმენტები", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({ children: [new TextRun({ text: "მისამართი: /hr-tools", italics: true })] }),
        new Paragraph({ children: [new TextRun({ text: "• Workflow კონსტრუქტორი და დამტკიცების ჯაჭვები" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ონბორდინგი და ოფბორდინგი" })] }),
        new Paragraph({ children: [new TextRun({ text: "• Wiki, ცოდნის ბაზა და AI დოკუმენტები" })] }),
        new Paragraph({ children: [new TextRun({ text: "• გემიფიკაცია, უნარების მატრიცა, გასაუბრება წასვლისას" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ბენეფიტების მინიჭება და აღრიცხვა: /granted-benefits" })] }),

        // Step 18 - History
        new Paragraph({
          children: [new TextRun({ text: "1️⃣8️⃣ ცვლილებების ისტორია და დაგეგმვა", bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({ children: [new TextRun({ text: "მისამართი: თანამშრომლის ბარათი → ისტორია", italics: true })] }),
        new Paragraph({ children: [new TextRun({ text: "• პოზიციის, ხელფასის ან დეპარტამენტის ცვლილება მომავალი თარიღით" })] }),
        new Paragraph({ children: [new TextRun({ text: "• დაგეგმილი ცვლილება ავტომატურად ძალაში შედის მითითებულ დღეს" })] }),
        new Paragraph({ children: [new TextRun({ text: "• ყველა ცვლილება ფიქსირდება აუდიტის ჟურნალში (/audit-logs)" })] }),

        // Important Notes
        new Paragraph({
          children: [new TextRun({ text: "⚠️ მნიშვნელოვანი შენიშვნები", bold: true, size: 32, color: "DC2626" })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({
          children: [new TextRun({ text: "1. თანმიმდევრობის დაცვა აუცილებელია - თანამშრომლის რეგისტრაციისას საჭიროა წინასწარ შექმნილი დეპარტამენტები, პოზიციები და გრაფიკები" })]
        }),
        new Paragraph({
          children: [new TextRun({ text: "2. პირველი მომხმარებელი = Admin - ფრეშ პროექტზე პირველი დარეგისტრირებული ავტომატურად იღებს Admin უფლებებს" })]
        }),
        new Paragraph({
          children: [new TextRun({ text: "3. იერარქია - დეპარტამენტების იერარქია მნიშვნელოვანია მენეჯერების და თანამშრომლების კავშირისთვის" })]
        }),
        new Paragraph({
          children: [new TextRun({ text: "4. გრაფიკები - სწორი გრაფიკი აუცილებელია დასწრების და ხელფასის სწორი გაანგარიშებისთვის" })]
        }),
        new Paragraph({
          children: [new TextRun({ text: "5. რეკლამები - რეკლამებს აქვთ ნახვისა და კლიკების სტატისტიკა ანალიტიკისთვის" })]
        }),

        // Checklist
        new Paragraph({
          children: [new TextRun({ text: "✅ შემოწმების ჩამონათვალი", bold: true, size: 32, color: "16A34A" })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 }
        }),
        new Paragraph({ children: [new TextRun({ text: "☐ პირველი Admin დარეგისტრირებულია" })] }),
        new Paragraph({ children: [new TextRun({ text: "☐ კომპანიის პარამეტრები შევსებულია" })] }),
        new Paragraph({ children: [new TextRun({ text: "☐ დეპარტამენტები შექმნილია" })] }),
        new Paragraph({ children: [new TextRun({ text: "☐ პოზიციები შექმნილია თითოეული დეპარტამენტისთვის" })] }),
        new Paragraph({ children: [new TextRun({ text: "☐ გრაფიკის შაბლონები შექმნილია" })] }),
        new Paragraph({ children: [new TextRun({ text: "☐ შვებულების ტიპები კონფიგურირებულია" })] }),
        new Paragraph({ children: [new TextRun({ text: "☐ Custom როლები შექმნილია (საჭიროების შემთხვევაში)" })] }),
        new Paragraph({ children: [new TextRun({ text: "☐ თანამშრომლები დარეგისტრირებულია" })] }),
        new Paragraph({ children: [new TextRun({ text: "☐ ფილიალები შექმნილია და თანამშრომლებზე მიბმულია" })] }),
        new Paragraph({ children: [new TextRun({ text: "☐ მობილური დასწრების რადიუსი კონფიგურირებულია" })] }),
        new Paragraph({ children: [new TextRun({ text: "☐ ხელშეკრულების შაბლონები და ვადის შეტყობინებები ჩართულია" })] }),
        new Paragraph({ children: [new TextRun({ text: "☐ Google Drive დაკავშირებულია" })] }),
        new Paragraph({ children: [new TextRun({ text: "☐ მივლინების პოლიტიკა და per diem განსაზღვრულია" })] }),
        new Paragraph({ children: [new TextRun({ text: "☐ ხელმძღვანელებზე საშტატო ლიმიტები მითითებულია" })] }),
        new Paragraph({ children: [new TextRun({ text: "☐ რეკლამები კონფიგურირებულია (არასავალდებულო)" })] }),
      ]
    }]
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `სისტემის_კონფიგურაცია_${new Date().toISOString().split('T')[0]}.docx`);
};
