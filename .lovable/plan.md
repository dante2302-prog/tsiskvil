## გეგმა: 4 ახალი ფუნქცია

### 1. Workflow Builder (`/workflow-builder`)
ვიზუალური drag-and-drop ავტომატიზაციის კონსტრუქტორი.
- ბაზა: `workflows`, `workflow_nodes`, `workflow_edges`, `workflow_runs` ცხრილები
- UI: React Flow-ით (უკვე გვაქვს `@xyflow/react` დამოკიდებულება — შევამოწმებ, თუ არა — დავამატებ)
- კვანძების ტიპები: Trigger (event/cron), Condition (if/else), Action (notification, email, SMS, task create, status update), Delay
- Edge function: `workflow-executor` — ასრულებს workflow-ს trigger-ის გააქტიურებისას
- Cron job: ყოველ წუთს scheduled trigger-ების შემოწმება

### 2. Multi-level Approvals
მრავალდონიანი დამტკიცების ჯაჭვი (მაგ: manager → HR → CFO).
- ბაზა: `approval_chains` (template), `approval_chain_steps` (level, role, threshold), `approval_requests`, `approval_steps` (status per level)
- ინტეგრაცია არსებულ მოდულებთან: Leave, BusinessTrip, Overtime, Expense — დამატებითი `approval_chain_id` ველი
- UI: `/approval-chains` — chain-ების კონფიგურაცია; თითოეულ request-ში progress indicator (Step 1/3 ✓, Step 2/3 ⏳)
- Logic: ერთი დონის დადასტურების შემდეგ ავტომატურად შემდეგ approver-ს ეგზავნება notification

### 3. Offboarding Module (`/offboarding`)
სრული offboarding checklist workflow.
- ბაზა: `offboarding_processes` (employee_id, last_day, status), `offboarding_tasks` (category: equipment_return / access_revocation / knowledge_transfer / exit_interview / final_payment, assignee, due_date, completed)
- Template tasks: ნაგულისხმევი checklist (laptop, badge, email access, VPN, knowledge handover doc, exit interview, final salary)
- UI: Kanban + checklist view, progress bar
- ინტეგრაცია: ExitInterview, employee status → inactive

### 4. Career Timeline ვიჯეტი
ვიზუალური დროითი ხაზი EmployeeProfile-ში.
- მონაცემთა წყარო: `employee_position_history`, `salary_history`, `department_history` (თუ არ არსებობს — შევქმნი; თუ კი — ვუკავშირდები)
- UI: ვერტიკალური timeline კომპონენტი (`CareerTimeline.tsx`) — წერტილებით პოზიციის/ხელფასის/დეპარტამენტის ცვლილებებზე
- ჩასმა: `EmployeeProfile.tsx`-ში ახალი ტაბი "კარიერა"

### თანმიმდევრობა
1. Career Timeline (ყველაზე მცირე, სწრაფი)
2. Offboarding Module
3. Multi-level Approvals
4. Workflow Builder (ყველაზე დიდი)

### ტექნიკური დეტალები
- ყველა ცხრილზე RLS + GRANT-ები (single-tenant)
- ლოკალიზაცია: ka/en ორივე ენაზე
- Dark mode + semantic tokens
- Sidebar-ში ახალი menu items: "Workflow Builder", "Approval Chains", "Offboarding"
- Edge functions: `workflow-executor`, `approval-chain-notify`

### რისკები
- React Flow დიდი bundle — lazy load
- Workflow executor უსაფრთხოება: მხოლოდ ნებადართული action-ები, არა arbitrary SQL
- მიგრაცია არსებული single-level approval-ებიდან: ძველი ლოგიკა შენარჩუნებული, ახალი chain ოპციონალურია