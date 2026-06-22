## მიზანი
HR ინსტრუმენტების ჰაბში (`/hr-tools`) ბარათების სახით დაემატოს 6 ფუნქცია.

## დასამატებელი ბარათები
| სათაური | მარშრუტი | ხატულა |
|---|---|---|
| Workflow კონსტრუქტორი | `/workflow-builder` | Workflow |
| დამტკიცების ჯაჭვები | `/approval-chains` | GitBranch |
| ოფბორდინგი | `/offboarding` | LogOut |
| Wiki | `/wiki` | BookOpen |
| AI დოკუმენტები | `/ai-documents` | FileText |
| გემიფიკაცია | `/recognition` | Trophy |

ყველა მარშრუტი უკვე არსებობს `App.tsx`-ში.

## ცვლილებები
- `src/pages/HRTools.tsx` — დაემატოს 6 ახალი ჩანაწერი `hrToolCards` მასივში, განახლდეს lucide-react იმპორტები (`Workflow`, `GitBranch`, `BookOpen`, `FileText`, `Trophy`).

ცვლილება მხოლოდ პრეზენტაციულ კოდშია — ბიზნეს ლოგიკა და მარშრუტიზაცია არ იცვლება.