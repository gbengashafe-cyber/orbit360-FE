import { MODULE_SCHEMAS } from './modules';
import { Separator } from '@/components/ui/separator';
import { FieldDisplay } from './shared/field-display';
import { TYPE_RENDERERS } from './shared/field-renderers';
import { resolvePath } from './shared/resolve.path';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmployeeSuspensionSchema } from './modules/employee';
import { loanEventSchema } from './modules/loan';

export function RequestDetailsView({ item, moduleName }) {
  const schema =
    moduleName === 'employees' && item?.suspensionRequest
      ? EmployeeSuspensionSchema
      : moduleName === 'loans' && item?.eventRequests?.length
        ? loanEventSchema
        : MODULE_SCHEMAS[moduleName];

  if (!schema) {
    return <p className="text-sm text-gray-500">No schema available for this module.</p>;
  }

  return (
    <div className="px-1">
      <div className="space-y-6">
        {schema.sections.map((section) => (
          <div key={section.title} className="space-y-4">
            {section.title && (
              <>
                <h3 className="text-sm font-semibold text-gray-700">{section.title}</h3>
                <Separator />
              </>
            )}
            {section.layout === 'comparison' ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Field</TableHead>
                    <TableHead>Current</TableHead>
                    <TableHead>Requested</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {section.fields.map((field) => {
                    const current = resolvePath(item, field.currentPath);
                    const requested = resolvePath(item, field.requestedPath);
                    const before = field.formatter ? field.formatter(current, item) : current;
                    const after = field.formatter ? field.formatter(requested, item) : requested;
                    return (
                      <TableRow key={field.label}>
                        <TableCell className="font-medium">{field.label}</TableCell>
                        <TableCell>{String(before ?? '—')}</TableCell>
                        <TableCell>{String(after ?? '—')}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <div className="grid grid-cols-2 gap-6 pb-8">
                {section.fields.map((field, index) => {
                  const rawValue = resolvePath(item, field.path);
                  const formattedValue = field.formatter ? field.formatter(rawValue, item) : rawValue;
                  const renderer = TYPE_RENDERERS[field.type];
                  const value = renderer ? renderer(formattedValue) : formattedValue;

                  return <FieldDisplay key={index} label={field.label} value={value} fullWidth={field.fullWidth} />;
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
