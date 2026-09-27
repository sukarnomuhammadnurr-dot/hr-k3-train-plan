<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Multi-tenant: every data table has company_id defaulting to current_company_id(); RLS scopes admins to their company. Why: one app serves many companies with isolated data.
- Company settings (name, logo, cover, theme) live in `companies`; `app_settings` is legacy. Why: settings are per company.
- Public evaluation link is /evaluasi?c=<Company ID>. Why: anonymous participants must be routed to the right company.
