# KPI template builder

Use the existing KPI Templates route and frontend permission architecture. Select published library versions, validate each row and distribute weights in hundredths of a percent. Use shared form, table and status components. Persist templates and employee-specific assignments together through the shared mock adapter. Verify independent approval, employee eligibility, scorecard immutability and browser interactions.

## Workflow and assignment

Open KPI Management → KPI Templates. The fictional Operations template uses two published library definitions. Start a new template or duplicate an existing version. Empty applicability selections mean all listed groups. The scorecard preview and employee portal share the same renderer. Equal distribution assigns leftover hundredths to the first rows in display order.

The template view grant is VIEW_KPI_KPI_TEMPLATES. MANAGE_KPI_TEMPLATES controls editing, submission, activation and archiving. APPROVE_KPI_TEMPLATES permits independent review. MANAGE_KPI_ASSIGNMENTS permits assignment of effective active versions. ALLOW_DUPLICATE_TEMPLATE_KPIS and WAIVE_MANDATORY_TEMPLATE_KPIS separately require a recorded reason for the relevant exception.

Assignment validates cycle and employee eligibility, row-level locks and the final 100% weight. An employee can have one scorecard per cycle. Each assigned row pins its published KPI version, template version, target and weight. HR can review assigned cards from their template version. Employees can read their own template scorecards in My Performance. Browser storage is shared only within the same local browser origin. The frontend grants and local mock persistence simulate the workflow.
