# Faceted Search Pattern: application dependency inventory

Source reference only. A page is not a standalone recipe: preserve its application dependency closure, table/API contracts, shared components, plug-ins, static assets and destination pages. No local compiler, SQL execution, import or browser verification is implied. Preserve target authentication and authorization when adapting.

Pinned source: https://github.com/oracle/apex/tree/4124cd1dac0405d0ff20d0279945264167ae4e7c/sample-apps/faceted-search-pattern/apexlang/oracle-apex-faceted-search-patterns/

The list below is an inventory of the source application, not a statement that every file is required by each page. Inspect the page's SQL, item bindings, shared references, handlers and links, then retrieve the needed dependencies from the pinned source. Database setup is a separate authorized task. Do not copy the source application's deployments, authentication or authorization over an existing application.

11 included page templates of 13 source pages; 29 source APEXlang files.

## Source files

- .apex/apexlang.json
- application.apx
- deployments/default.json
- page-groups.apx
- pages/p00000-global-page.apx
- pages/p00001-faceted-search-patterns.apx
- pages/p00004-fs-01-content-row.apx
- pages/p00005-fs-02-cards.apx
- pages/p00007-fs-03-search-only-classic-report.apx
- pages/p00009-fs-04-map.apx
- pages/p00010-fs-05-calendar.apx
- pages/p00011-event-invitation.apx
- pages/p00012-fs-06-timeline.apx
- pages/p00015-employee-profile.apx
- pages/p00017-fs-07-search-dashboard.apx
- pages/p00020-fs-08-grouped-rows.apx
- pages/p09999-login.apx
- shared-components/authentications.apx
- shared-components/authorizations.apx
- shared-components/breadcrumbs/breadcrumb.apx
- shared-components/build-options.apx
- shared-components/component-settings.apx
- shared-components/lists/navigation-bar.apx
- shared-components/lists/navigation-menu.apx
- shared-components/lovs/boolean.apx
- shared-components/static-files.apx
- shared-components/static-files/APEX$DATA$PKG/FSP_COST_CENTERS$188552.zip
- shared-components/static-files/APEX$DATA$PKG/FSP_COUNTRIES$663609.zip
- shared-components/static-files/APEX$DATA$PKG/FSP_EMPLOYEES$534467.zip
- shared-components/static-files/APEX$DATA$PKG/FSP_EMPLOYEE_EVENTS$50463.zip
- shared-components/static-files/APEX$DATA$PKG/FSP_EMPLOYEE_GROUPS$182398.zip
- shared-components/static-files/APEX$DATA$PKG/FSP_EMPLOYEE_SKILLS$908337.zip
- shared-components/static-files/APEX$DATA$PKG/FSP_GROUPS$17017.zip
- shared-components/static-files/APEX$DATA$PKG/FSP_LOCATIONS$280096.zip
- shared-components/static-files/APEX$DATA$PKG/FSP_PATTERNS$674302.zip
- shared-components/static-files/APEX$DATA$PKG/FSP_SKILLS$950790.zip
- shared-components/static-files/APEX$DATA$PKG/FSP_TASKS$682287.zip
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
- supporting-objects/install-scripts/faceted-search-patterns-data-model.sql
- supporting-objects/install-scripts/faceted-search-patterns-data-pkg.sql
- supporting-objects/substitutions.apx
- supporting-objects/supporting-objects.apx
