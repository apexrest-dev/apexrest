# Sample Directory Search: application dependency inventory

Source reference only. A page is not a standalone recipe: preserve its application dependency closure, table/API contracts, shared components, plug-ins, static assets and destination pages. No local compiler, SQL execution, import or browser verification is implied. Preserve target authentication and authorization when adapting.

Pinned source: https://github.com/oracle/apex/tree/4124cd1dac0405d0ff20d0279945264167ae4e7c/sample-apps/sample-directory-search/apexlang/sample-directory-search/

The list below is an inventory of the source application, not a statement that every file is required by each page. Inspect the page's SQL, item bindings, shared references, handlers and links, then retrieve the needed dependencies from the pinned source. Database setup is a separate authorized task. Do not copy the source application's deployments, authentication or authorization over an existing application.

6 included page templates of 8 source pages; 30 source APEXlang files.

## Source files

- .apex/apexlang.json
- application.apx
- deployments/default.json
- page-groups.apx
- pages/p00000-global-page.apx
- pages/p00001-home.apx
- pages/p00002-employees.apx
- pages/p00003-employees-content-row.apx
- pages/p00004-edit-employee.apx
- pages/p00006-employee-faceted-search.apx
- pages/p00201-data-and-index.apx
- pages/p09999-login.apx
- shared-components/authentications.apx
- shared-components/authorizations.apx
- shared-components/breadcrumbs/breadcrumb.apx
- shared-components/build-options.apx
- shared-components/component-settings.apx
- shared-components/lists/navigation-bar.apx
- shared-components/lists/navigation-menu.apx
- shared-components/lovs/boolean.apx
- shared-components/lovs/cost-center.apx
- shared-components/lovs/cost-centers-cost-center-description.apx
- shared-components/lovs/employees-first-name.apx
- shared-components/lovs/groups.apx
- shared-components/search-configs/employees.apx
- shared-components/static-files.apx
- shared-components/static-files/icons/app-icon-144-rounded.png
- shared-components/static-files/icons/app-icon-192.png
- shared-components/static-files/icons/app-icon-256-rounded.png
- shared-components/static-files/icons/app-icon-32.png
- shared-components/static-files/icons/app-icon-512.png
- shared-components/themes/universal-theme/static-files.apx
- shared-components/themes/universal-theme/static-files/2457324691270432357.css
- shared-components/themes/universal-theme/theme.apx
- supporting-objects/deinstall-script.sql
- supporting-objects/install-scripts.apx
- supporting-objects/install-scripts/create-tables.sql
- supporting-objects/install-scripts/eba-search-text-data-body.sql
- supporting-objects/install-scripts/eba-search-text-data-spec.sql
- supporting-objects/install-scripts/eba-search-text-helper-body.sql
- supporting-objects/install-scripts/eba-search-text-helper-spec.sql
- supporting-objects/install-scripts/initialize.sql
- supporting-objects/substitutions.apx
- supporting-objects/supporting-objects.apx
- supporting-objects/validations.apx
