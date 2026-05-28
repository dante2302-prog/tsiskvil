import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Shield, Database, Eye, Lock, UserCheck, Mail } from 'lucide-react';
import { PageTransition } from '@/components/PageTransition';

const PrivacyPolicy = () => {
  return (
    <PageTransition>
      <div className="max-w-4xl mx-auto p-6 space-y-8">
        <div className="text-center space-y-4">
          <Shield className="h-16 w-16 mx-auto text-primary" />
          <h1 className="text-4xl font-bold">კონფიდენციალობის პოლიტიკა</h1>
          <p className="text-muted-foreground">ISO/IEC 27018 შესაბამისობა</p>
          <p className="text-sm text-muted-foreground">ბოლო განახლება: 2024 წლის დეკემბერი</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              1. რა მონაცემებს ვაგროვებთ
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p>ჩვენ ვაგროვებთ შემდეგ პერსონალურ მონაცემებს:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>საიდენტიფიკაციო მონაცემები:</strong> სახელი, გვარი, პირადი ნომერი</li>
              <li><strong>საკონტაქტო მონაცემები:</strong> ელ.ფოსტა, ტელეფონის ნომერი, მისამართი</li>
              <li><strong>სამუშაო მონაცემები:</strong> პოზიცია, დეპარტამენტი, ხელფასი, დასწრება</li>
              <li><strong>ფინანსური მონაცემები:</strong> საბანკო რეკვიზიტები ხელფასის გადასარიცხად</li>
              <li><strong>ტექნიკური მონაცემები:</strong> IP მისამართი, ბრაუზერის ტიპი, სესიის მონაცემები</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5" />
              2. როგორ ვიყენებთ მონაცემებს
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p>პერსონალური მონაცემები გამოიყენება მხოლოდ შემდეგი მიზნებისთვის:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>ადამიანური რესურსების მართვა</li>
              <li>ხელფასების გაანგარიშება და გადახდა</li>
              <li>დასწრების აღრიცხვა</li>
              <li>შვებულებების და მივლინებების მართვა</li>
              <li>საკანონმდებლო მოთხოვნების დაცვა</li>
              <li>უსაფრთხოების უზრუნველყოფა</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" />
              3. მონაცემთა დაცვა
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p>ჩვენ ვიყენებთ შემდეგ უსაფრთხოების ზომებს:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>დაშიფვრა:</strong> ყველა მონაცემი დაშიფრულია ტრანზიტში (TLS) და მოსვენების დროს</li>
              <li><strong>წვდომის კონტროლი:</strong> როლებზე დაფუძნებული წვდომის სისტემა (RLS)</li>
              <li><strong>აუდიტი:</strong> ყველა მოქმედება ფიქსირდება აუდიტ ჟურნალში</li>
              <li><strong>ავთენტიფიკაცია:</strong> მკაცრი პაროლის პოლიტიკა</li>
              <li><strong>მონიტორინგი:</strong> რეალურ დროში უსაფრთხოების მონიტორინგი</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="h-5 w-5" />
              4. თქვენი უფლებები
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p>თქვენ გაქვთ შემდეგი უფლებები:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>წვდომა:</strong> მოითხოვოთ თქვენი პერსონალური მონაცემების ასლი</li>
              <li><strong>შესწორება:</strong> მოითხოვოთ არასწორი მონაცემების გასწორება</li>
              <li><strong>წაშლა:</strong> მოითხოვოთ თქვენი მონაცემების წაშლა</li>
              <li><strong>გადატანა:</strong> მიიღოთ თქვენი მონაცემები მანქანით წაკითხვად ფორმატში</li>
              <li><strong>წინააღმდეგობა:</strong> გამოთქვათ წინააღმდეგობა მონაცემთა დამუშავებაზე</li>
            </ul>
            <Separator className="my-4" />
            <p className="text-sm text-muted-foreground">
              თქვენი უფლებების რეალიზაციისთვის გამოიყენეთ "მონაცემთა მოთხოვნა" განყოფილება 
              უსაფრთხოების გვერდზე ან დაგვიკავშირდით.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              5. კონტაქტი
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p>კონფიდენციალობასთან დაკავშირებული შეკითხვებისთვის დაგვიკავშირდით:</p>
            <p className="mt-2 text-muted-foreground">მონაცემთა დაცვის ოფიცერი (DPO)</p>
          </CardContent>
        </Card>
      </div>
    </PageTransition>
  );
};

export default PrivacyPolicy;
