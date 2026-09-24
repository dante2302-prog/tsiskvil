import { useLocation, Link } from "react-router-dom";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Home } from "lucide-react";

// Map of routes to Georgian names
const routeNames: Record<string, string> = {
  "/": "მთავარი",
  "/dashboard": "მართვის პანელი",
  "/employees": "თანამშრომლები",
  "/employee-portal": "თანამშრომლის პორტალი",
  "/employee-profile": "პროფილი",
  "/leave-requests": "შვებულების მოთხოვნები",
  "/attendance": "დასწრება",
  "/calendar": "კალენდარი",
  "/payroll": "ხელფასები",
  "/pension-payments": "პენსიის გადახდები",
  "/work-time-tracking": "სამუშაო დროის აღრიცხვა",
  "/documents": "დოკუმენტები",
  "/notifications": "შეტყობინებები",
  "/work-schedules": "სამუშაო გრაფიკები",
  "/shift-schedules": "ცვლების გრაფიკები",
  "/public-holidays": "სახელმწიფო დღესასწაულები",
  "/reports": "ანგარიშები",
  "/leave-statistics": "შვებულების სტატისტიკა",
  "/vacancies": "ვაკანსიები",
  "/candidates": "კანდიდატები",
  "/chat": "ჩატი",
  "/vehicle-requests": "ავტომობილის მოთხოვნები",
  "/business-trip-requests": "მივლინების მოთხოვნები",
  "/organizational-structure": "ორგანიზაციული სტრუქტურა",
  "/disciplinary": "დისციპლინური",
  "/feedback": "უკუკავშირი",
  "/admin-panel": "ადმინისტრატორის პანელი",
  "/security": "უსაფრთხოება",
  "/tasks": "დავალებები",
  "/settings": "პარამეტრები",
  "/help": "დახმარება",
  "/training": "ტრენინგები",
  "/onboarding": "ადაპტაცია",
  "/onboarding-templates": "ადაპტაციის შაბლონები",
  "/benefits": "შეღავათები",
  "/benefits-admin": "შეღავათების მართვა",
  "/compensation": "კომპენსაცია",
  "/okr": "OKR მართვა",
  "/recognition": "აღიარება",
  "/pulse-surveys": "გამოკითხვები",
  "/assets": "აქტივები",
  "/budget-planning": "ბიუჯეტის დაგეგმვა",
  "/budget-expenses": "ბიუჯეტის ხარჯები",
  "/role-management": "როლების მართვა",
  "/sms-settings": "SMS პარამეტრები",
  "/integrations": "ინტეგრაციები",
  "/schedule-templates": "გრაფიკების შაბლონები",
};

export function DynamicBreadcrumb() {
  const location = useLocation();
  const pathnames = location.pathname.split("/").filter((x) => x);

  if (
    location.pathname === "/auth" ||
    location.pathname.startsWith("/presentation")
  ) {
    return null;
  }

  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap min-w-0">
        <BreadcrumbItem className={pathnames.length ? "hidden sm:inline-flex" : ""}>
          <BreadcrumbLink asChild>
            <Link to="/" className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors">
              <Home className="h-3.5 w-3.5" />
              <span className="text-sm">მთავარი</span>
            </Link>
          </BreadcrumbLink>
        </BreadcrumbItem>

        {pathnames.map((pathname, index) => {
          const routeTo = `/${pathnames.slice(0, index + 1).join("/")}`;
          const isLast = index === pathnames.length - 1;
          const displayName = routeNames[routeTo] || pathname;

          return (
            <div key={routeTo} className={`items-center gap-2 min-w-0 ${isLast ? "flex" : "hidden sm:flex"}`}>
              <BreadcrumbSeparator className="text-muted-foreground/40 hidden sm:block" />
              <BreadcrumbItem className="min-w-0">
                {isLast ? (
                  <BreadcrumbPage className="text-foreground font-medium text-sm truncate block">{displayName}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link to={routeTo} className="text-muted-foreground hover:text-foreground transition-colors text-sm">{displayName}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </div>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
