# Data and Index — Sample Directory Search

Source reference only. A page is not a standalone recipe: preserve its application dependency closure, table/API contracts, shared components, plug-ins, static assets and destination pages. No local compiler, SQL execution, import or browser verification is implied. Preserve target authentication and authorization when adapting.

Source: https://github.com/oracle/apex/blob/4124cd1dac0405d0ff20d0279945264167ae4e7c/sample-apps/sample-directory-search/apexlang/sample-directory-search/pages/p00201-data-and-index.apx

Copyright (c) Oracle and/or its affiliates. UPL-1.0; see ORACLE-LICENSE.txt.

APEX 26.2; MMD 26.2.0+3479. Original source SHA-256: a3c10b7d5821b5b0c89f1277818071560da7ff7d19ca823389225f2b916dee3d.

Application dependency inventory: oracle:26.2:public-template/sample-directory-search/dependencies.

<!-- BEGIN ORIGINAL APEXLANG -->
````apexlang
page 201 (
    name: Data and Index
    alias: DATA-AND-INDEX
    title: Data and Index
    appearance {
        pageTemplate: @/standard
        templateOptions: #DEFAULT#
    }
    security {
        authorizationScheme: mustNotBePublicUser
    }
    help {
        helpText: This page provides a brief overview on the data tables and the details of the Oracle Text Index.
    }

    region breadcrumb (
        name: Breadcrumb
        type: breadcrumb
        source {
            breadcrumb: @breadcrumb
        }
        layout {
            sequence: 10
            slot: breadcrumbBar
        }
        appearance {
            template: @/title-bar
            templateOptions: [
                #DEFAULT#
                t-BreadcrumbRegion--useBreadcrumbTitle
            ]
        }
        componentAppearance {
            breadcrumbTemplate: @/breadcrumb
            templateOptions: #DEFAULT#
        }
    )

    region data-details (
        name: Data
        type: classicReport
        source {
            location: localDatabase
            type: sqlQuery
            sqlQuery:
                ```sql
                select (select count(*) from eba_srch_txt_employees)    as employees_count,
                       (select count(*) from eba_srch_txt_cost_centers) as cost_center_count,
                       (select count(*) from eba_srch_txt_groups)       as groups_count
                from sys.dual
                ```
        }
        layout {
            sequence: 10
            slot: body
        }
        appearance {
            template: @/standard
            templateOptions: [
                #DEFAULT#
                t-Region--noUI
                t-Region--scrollBody
            ]
        }
        componentAppearance {
            template: @/value-attribute-pairs-column
            templateOptions: [
                #DEFAULT#
                t-AVPList--leftAligned
                t-Report--hideNoPagination
            ]
        }

        column COST_CENTER_COUNT (
            reportColumnQueryId: 2
            derivedColumn: N
            heading {
                heading: Cost Center Count
                alignment: end
            }
            layout {
                sequence: 20
                columnAlignment: end
            }
        )

        column EMPLOYEES_COUNT (
            reportColumnQueryId: 1
            derivedColumn: N
            heading {
                heading: Employees Count
                alignment: end
            }
            layout {
                sequence: 10
                columnAlignment: end
            }
        )

        column GROUPS_COUNT (
            reportColumnQueryId: 3
            derivedColumn: N
            heading {
                heading: Groups Count
                alignment: end
            }
            layout {
                sequence: 30
                columnAlignment: end
            }
        )

    )

    region text-index-details (
        name: Text Index
        type: classicReport
        source {
            location: localDatabase
            type: sqlQuery
            sqlQuery:
                ```sql
                select idx_name,
                       idx_table,
                       idx_sync_type,
                       idx_status,
                       idx_last_ddl_time
                  from ctx_user_indexes
                 where idx_name = 'FT_EBA_SRCH_TXT_EMPS_FTIDX_IDX'
                ```
        }
        layout {
            sequence: 20
            slot: body
        }
        appearance {
            template: @/standard
            templateOptions: [
                #DEFAULT#
                t-Region--noUI
                t-Region--scrollBody
            ]
        }
        componentAppearance {
            template: @/value-attribute-pairs-column
            templateOptions: [
                #DEFAULT#
                t-AVPList--leftAligned
                t-Report--hideNoPagination
            ]
        }

        column IDX_LAST_DDL_TIME (
            reportColumnQueryId: 5
            derivedColumn: N
            heading {
                heading: Last DDL Time
            }
            layout {
                sequence: 50
            }
            appearance {
                formatMask: SINCE
            }
        )

        column IDX_NAME (
            reportColumnQueryId: 1
            derivedColumn: N
            heading {
                heading: Index Name
            }
            layout {
                sequence: 10
            }
        )

        column IDX_STATUS (
            reportColumnQueryId: 4
            derivedColumn: N
            heading {
                heading: Status
            }
            layout {
                sequence: 40
            }
        )

        column IDX_SYNC_TYPE (
            reportColumnQueryId: 3
            derivedColumn: N
            heading {
                heading: Synchronization
            }
            layout {
                sequence: 30
            }
        )

        column IDX_TABLE (
            reportColumnQueryId: 2
            derivedColumn: N
            heading {
                heading: Table Name
            }
            layout {
                sequence: 20
            }
        )

    )

)


````
