-- Add replacement employee field to leave_requests
ALTER TABLE public.leave_requests
ADD COLUMN replacement_employee_id UUID REFERENCES public.employees(id) ON DELETE SET NULL;

-- Add index for better query performance
CREATE INDEX idx_leave_requests_replacement_employee 
ON public.leave_requests(replacement_employee_id);

COMMENT ON COLUMN public.leave_requests.replacement_employee_id IS 'შემცვლელი თანამშრომელი შვებულების პერიოდში';