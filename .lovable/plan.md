# Internal Knowledge Base (Wiki) მოდული

კორპორაციული Wiki TalentOS-ის შიგნით — Spaces + იერარქიული გვერდები + markdown + ვერსიონირება + კომენტარები, რომელიც ავტომატურად ასაზრდოებს ნინას (AI) `knowledge_base`-ს.

## სკოპი

- **Spaces** (განყოფილებების მიხედვით: HR, Finance, IT, Operations და ა.შ.)
- **იერარქიული გვერდები** (parent/child, ხის სტრუქტურა sidebar-ში)
- **Markdown რედაქტორი** (preview-ით, code blocks, table support)
- **ვერსიონირება** — ყოველი save ქმნის ვერსიას, შესაძლებელია ისტორიის ნახვა და restore
- **კომენტარები** გვერდის ბოლოში
- **მონიშვნა**: pinned, draft, published, archived
- **ძებნა** — სათაური + კონტენტი + tags
- **AI ავტო-სინქი** — published გვერდი ავტომატურად ემატება `knowledge_base`-ში

## წვდომის მოდელი (მარტივი)

- **ყველა თანამშრომელი**: კითხულობს ყველა `published` გვერდს, წერს კომენტარებს
- **Admin / HR**: ქმნის/არედაქტირებს/შლის Spaces-ს და გვერდებს
- **Author tracking**: ვინ შექმნა / ვინ ბოლოს განაახლა (audit-ისთვის)

## AI ინტეგრაცია (ავტომატური)

გვერდის `published` სტატუსზე გადასვლისას DB trigger:
- აკეთებს upsert-ს `knowledge_base` ცხრილში (`source_wiki_page_id` ველის მიხედვით)
- კატეგორია მოდის Space-დან, tags — გვერდიდან
- `unpublish`/`delete` → `knowledge_base.is_active = false`

ეს ნიშნავს რომ HR ერთხელ წერს — ნინაც ხედავს, თანამშრომელიც.

## მონაცემთა მოდელი

```text
wiki_spaces
  - key (slug), name, description, icon, color, sort_order

wiki_pages
  - space_id, parent_id (self-ref), slug, title
  - content (markdown), excerpt
  - status: draft | published | archived
  - tags[], is_pinned, sort_order
  - created_by, updated_by, published_at

wiki_page_versions
  - page_id, version_number, title, content
  - created_by, created_at, change_summary

wiki_page_comments
  - page_id, user_id, content, parent_comment_id (threading)

knowledge_base
  - + source_wiki_page_id (nullable, unique)
```

RLS:
- `wiki_spaces`: read = authenticated, write = admin/HR
- `wiki_pages`: read = authenticated (published), draft = მხოლოდ ავტორი + admin/HR, write = admin/HR
- `wiki_page_versions`: read = authenticated (published page), insert auto via trigger
- `wiki_page_comments`: read = authenticated, insert = ავტორი = თვითონ, update/delete = მფლობელი ან admin

## UI გვერდები

1. **`/wiki`** — Wiki Home: Spaces grid + recent pages + pinned + global ძებნა
2. **`/wiki/:spaceKey`** — Space view: მარცხნივ გვერდების ხე, მარჯვნივ Space-ის overview
3. **`/wiki/:spaceKey/:pageSlug`** — Page view: rendered markdown, ToC, კომენტარები, "Edit" და "History" ღილაკები (admin/HR)
4. **`/wiki/:spaceKey/:pageSlug/edit`** — Markdown editor split-view (edit | preview) + tags + status + "save as new version"
5. **`/wiki/:spaceKey/:pageSlug/history`** — ვერსიების სია, diff (მარტივი side-by-side), restore ღილაკი

ნავიგაცია: ახალი `BookOpen` ღილაკი TopNav-ში (`Wiki`), ასევე ბმული HR Tools hub-დან. ლოკალიზაცია — ka/en ორივე.

## ტექნიკური დეტალები

- **Markdown**: `react-markdown` + `remark-gfm` (უკვე გვაქვს ეკოსისტემაში). Code highlighting — `react-syntax-highlighter` (lazy).
- **Editor**: მარტივი `<Textarea>` + live preview იყოფა 50/50; მომავალში შესაძლოა WYSIWYG (გადავდოთ V2-სთვის).
- **Tree**: `wiki_pages.parent_id` self-reference; sidebar-ში recursive render.
- **Versioning trigger**: `BEFORE UPDATE` trigger ჩაწერს ძველ რიგს `wiki_page_versions`-ში თუ `content` ან `title` შეიცვალა.
- **AI sync trigger**: `AFTER INSERT OR UPDATE OF status, content, title ON wiki_pages` — `published` სტატუსზე upsert ში `knowledge_base` (linked via `source_wiki_page_id`). გვერდის წაშლისას ან `archived` სტატუსზე — `is_active = false`.
- **ძებნა**: ფაზა 1 — `ilike` `title`/`content`/`tags`-ზე. ფაზა 2 (არ შედის ამ მიგრაციაში) — pgvector embeddings, თუ მოგვიანებით საჭირო