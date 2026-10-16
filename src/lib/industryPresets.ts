export type LocalizedName = { ka: string; en: string };
export interface IndustryPreset {
  id: string;
  name: LocalizedName;
  departments: { name: LocalizedName; positions: LocalizedName[] }[];
  schedules: { name: LocalizedName; start: string; end: string; category: string; breakMinutes: number }[];
}
const n = (ka: string, en: string): LocalizedName => ({ ka, en });
export const industryPresets: IndustryPreset[] = [
  { id: 'hotel', name: n('სასტუმრო', 'Hotel'), departments: [
    { name: n('მიღება და ჯავშნები', 'Reception & Reservations'), positions: [n('რეცეფციონისტი', 'Receptionist'), n('ჯავშნების სპეციალისტი', 'Reservations Specialist')] },
    { name: n('ჰაუსქიფინგი', 'Housekeeping'), positions: [n('ჰაუსქიფინგის მენეჯერი', 'Housekeeping Manager'), n('ოთახების დამლაგებელი', 'Room Attendant')] },
    { name: n('კვება და სასმელები', 'Food & Beverage'), positions: [n('შეფ-მზარეული', 'Head Chef'), n('მიმტანი', 'Waiter')] },
    { name: n('ტექნიკური სამსახური', 'Maintenance'), positions: [n('ტექნიკოსი', 'Maintenance Technician')] },
  ], schedules: [
    { name: n('სასტუმრო - დილის ცვლა', 'Hotel - Morning shift'), start: '07:00', end: '15:00', category: 'shifts', breakMinutes: 30 },
    { name: n('სასტუმრო - საღამოს ცვლა', 'Hotel - Evening shift'), start: '15:00', end: '23:00', category: 'shifts', breakMinutes: 30 },
    { name: n('სასტუმრო - ღამის ცვლა', 'Hotel - Night shift'), start: '23:00', end: '07:00', category: 'shifts', breakMinutes: 30 },
  ] },
  { id: 'clinic', name: n('კლინიკა', 'Clinic'), departments: [
    { name: n('სამედიცინო სამსახური', 'Medical Services'), positions: [n('ექიმი', 'Physician'), n('სამედიცინო დირექტორი', 'Medical Director')] },
    { name: n('საექთნო სამსახური', 'Nursing'), positions: [n('ექთანი', 'Nurse'), n('უფროსი ექთანი', 'Head Nurse')] },
    { name: n('დიაგნოსტიკა', 'Diagnostics'), positions: [n('ლაბორანტი', 'Laboratory Technician')] },
    { name: n('პაციენტთა მომსახურება', 'Patient Services'), positions: [n('რეგისტრატორი', 'Patient Registrar')] },
  ], schedules: [
    { name: n('კლინიკა - დღის ცვლა', 'Clinic - Day shift'), start: '08:00', end: '20:00', category: 'shifts', breakMinutes: 60 },
    { name: n('კლინიკა - ღამის ცვლა', 'Clinic - Night shift'), start: '20:00', end: '08:00', category: 'shifts', breakMinutes: 60 },
    { name: n('კლინიკა - ამბულატორია', 'Clinic - Outpatient'), start: '09:00', end: '17:00', category: 'full', breakMinutes: 30 },
  ] },
  { id: 'retail', name: n('რითეილი', 'Retail'), departments: [
    { name: n('მაღაზიის ოპერაციები', 'Store Operations'), positions: [n('მაღაზიის მენეჯერი', 'Store Manager'), n('გაყიდვების კონსულტანტი', 'Sales Consultant')] },
    { name: n('სალარო', 'Checkout'), positions: [n('მოლარე', 'Cashier')] },
    { name: n('საწყობი და მიწოდება', 'Warehouse & Delivery'), positions: [n('საწყობის თანამშრომელი', 'Warehouse Associate'), n('მარაგების მენეჯერი', 'Inventory Manager')] },
    { name: n('მერჩენდაიზინგი', 'Merchandising'), positions: [n('მერჩენდაიზერი', 'Merchandiser')] },
  ], schedules: [
    { name: n('რითეილი - პირველი ცვლა', 'Retail - First shift'), start: '09:00', end: '17:00', category: 'shifts', breakMinutes: 30 },
    { name: n('რითეილი - მეორე ცვლა', 'Retail - Second shift'), start: '14:00', end: '22:00', category: 'shifts', breakMinutes: 30 },
  ] },
];