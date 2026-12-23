# Forms Patterns: application dependency inventory

Source reference only. A page is not a standalone recipe: preserve its application dependency closure, table/API contracts, shared components, plug-ins, static assets and destination pages. No local compiler, SQL execution, import or browser verification is implied. Preserve target authentication and authorization when adapting.

Pinned source: https://github.com/oracle/apex/tree/4124cd1dac0405d0ff20d0279945264167ae4e7c/sample-apps/forms-patterns/apexlang/sample-forms/

The list below is an inventory of the source application, not a statement that every file is required by each page. Inspect the page's SQL, item bindings, shared references, handlers and links, then retrieve the needed dependencies from the pinned source. Database setup is a separate authorized task. Do not copy the source application's deployments, authentication or authorization over an existing application.

10 included page templates of 12 source pages; 26 source APEXlang files.

## Source files

- .apex/apexlang.json
- application.apx
- deployments/default.json
- page-groups.apx
- pages/p00000-global-page.apx
- pages/p00001-expense-reports.apx
- pages/p00002-expense-report.apx
- pages/p00004-expense.apx
- pages/p00005-receipts.apx
- pages/p00006-receipt.apx
- pages/p00007-categories.apx
- pages/p00008-category.apx
- pages/p00009-receipt-file.apx
- pages/p00010-forms-patterns.apx
- pages/p00011-fp-04-editable-grid.apx
- pages/p09999-login.apx
- shared-components/authentications.apx
- shared-components/breadcrumbs/breadcrumb.apx
- shared-components/build-options.apx
- shared-components/component-settings.apx
- shared-components/lists/navigation-bar.apx
- shared-components/lists/navigation-menu.apx
- shared-components/static-files.apx
- shared-components/static-files/forms-patterns.css
- shared-components/static-files/icons/app-icon-144-rounded.png
- shared-components/static-files/icons/app-icon-192.png
- shared-components/static-files/icons/app-icon-256-rounded.png
- shared-components/static-files/icons/app-icon-32.png
- shared-components/static-files/icons/app-icon-512.png
- shared-components/themes/universal-theme/static-files.apx
- shared-components/themes/universal-theme/static-files/4397854249859164597.css
- shared-components/themes/universal-theme/theme.apx
- supporting-objects/deinstall-script.sql
- supporting-objects/install-scripts.apx
- supporting-objects/install-scripts/forms-patterns-receipts.sql
- supporting-objects/install-scripts/forms-patterns-sample-data.sql
- supporting-objects/install-scripts/forms-patterns-schema.sql
- supporting-objects/supporting-objects.apx
- supporting-objects/validations.apx
