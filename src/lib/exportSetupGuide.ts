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
        new Paragraph({ children: [new TextRun({ text: "☐ რეკლამები კონფიგურირებულია (არასავალდებულო)" })] }),
      ]
    }]
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `სისტემის_კონფიგურაცია_${new Date().toISOString().split('T')[0]}.docx`);
};
