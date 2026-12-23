# Receipt File — Forms Patterns

Source reference only. A page is not a standalone recipe: preserve its application dependency closure, table/API contracts, shared components, plug-ins, static assets and destination pages. No local compiler, SQL execution, import or browser verification is implied. Preserve target authentication and authorization when adapting.

Source: https://github.com/oracle/apex/blob/4124cd1dac0405d0ff20d0279945264167ae4e7c/sample-apps/forms-patterns/apexlang/sample-forms/pages/p00009-receipt-file.apx

Copyright (c) Oracle and/or its affiliates. UPL-1.0; see ORACLE-LICENSE.txt.

APEX 26.2; MMD 26.2.0+3479. Original source SHA-256: 50dbfb60181d7103224fb81258d30b1064eb2a3767c974f5878ea6618e6a88de.

Application dependency inventory: oracle:26.2:public-template/forms-patterns/dependencies.

<!-- BEGIN ORIGINAL APEXLANG -->
````apexlang
page 9 (
    name: Receipt File
    alias: RECEIPT-FILE
    title: Receipt File
    appearance {
        pageTemplate: @/standard
    }

    pageItem P9_RECEIPT_ID (
        type: hidden
        layout {
            sequence: 1000
            slot: body
        }
        security {
            sessionStateProtection: checksumRequiredSessionLevel
        }
    )

    process download (
        name: Open Receipt
        type: executeCode
        source {
            plsqlCode:
                ```plsql
                declare
                    l_blob blob;
                    l_mime varchar2(128);
                    l_name varchar2(255);
                begin
                    select file_content,mime_type,filename into l_blob,l_mime,l_name
                      from sfm_expense_receipts where receipt_id=:P9_RECEIPT_ID;
                    apex_http.download(p_blob=>l_blob,p_content_type=>l_mime,
                        p_filename=>l_name,p_is_inline=>true);
                end;
                ```
        }
        execution {
            sequence: 10
            point: beforeHeader
        }
        advanced {
            executionMappingIdentifier: 731000910
        }
    )

)


````
