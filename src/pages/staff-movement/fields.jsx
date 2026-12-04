import Combobox from '@/components/shared/combobox';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { FormField, formatDate, DatePicker } from '@/components/system';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { label } from './contract';

export function Field({
  name,
  title,
  value,
  onChange,
  options,
  type = 'text',
  error,
  hint,
  disabled = false,
  required = false,
  minDate,
  maxDate,
}) {
  const id = 'sm-' + name;
  const fieldLabel = title || label(name).replace(/ id$/, '');
  const items = options?.map((option) =>
    typeof option === 'object' ? { id: String(option.id), name: option.name } : { id: String(option), name: label(option) },
  );
  const selected = value == null ? '' : String(value);
  const useCombobox = items && (name.endsWith('Id') || items.length > 8);
  return (
    <FormField label={fieldLabel} htmlFor={id} error={error} hint={hint} required={required}>
      {items ? (
        useCombobox ? (
          <Combobox
            id={id}
            disabled={disabled}
            invalid={!!error}
            localSearch
            items={items}
            value={selected}
            getValue={(item) => item.id}
            getLabel={(item) => item.name}
            onSelect={(item) => onChange(item.id)}
            placeholder={'Select ' + fieldLabel.toLowerCase()}
            searchPlaceholder={'Search ' + fieldLabel.toLowerCase()}
            emptyText="No eligible options found."
          />
        ) : (
          <Select value={selected} disabled={disabled} onValueChange={onChange}>
            <SelectTrigger id={id} aria-invalid={!!error}>
              <SelectValue placeholder={'Select ' + fieldLabel.toLowerCase()} />
            </SelectTrigger>
            <SelectContent>
              {items.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )
      ) : type === 'date' ? (
        <DatePicker id={id} value={value || ''} onChange={onChange} disabled={disabled} minDate={minDate} maxDate={maxDate} />
      ) : type === 'textarea' ? (
        <Textarea id={id} disabled={disabled} value={value ?? ''} aria-invalid={!!error} maxLength={4000} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <Input id={id} disabled={disabled} value={value ?? ''} aria-invalid={!!error} type={type} onChange={(event) => onChange(event.target.value)} />
      )}
    </FormField>
  );
}

const assignmentValue = (assignment, key) =>
  assignment?.[key + 'Name'] ||
  (key === 'receivingSupervisor' ? assignment?.supervisorName : undefined) ||
  assignment?.[key] ||
  '—';

export function Comparison({ current = {}, proposed = {} }) {
  const rows = [['SBU', 'company'], ['Department', 'department'], ['Supervisor', 'supervisor']];
  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-left text-sm">
        <thead><tr><th className="p-3 font-medium">Assignment</th><th className="p-3 font-medium">Current</th><th className="p-3 font-medium">Proposed</th></tr></thead>
        <tbody>
          {rows.map(([title, key]) => (
            <tr className="border-t" key={key}>
              <th className="p-3 font-medium">{title}</th>
              <td className="p-3">{assignmentValue(current, key)}</td>
              <td className="p-3">{assignmentValue(proposed, key === 'supervisor' ? 'receivingSupervisor' : key)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Facts({ values, labels = {} }) {
  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      {Object.entries(values || {}).filter(([, fieldValue]) => fieldValue != null && fieldValue !== '' && typeof fieldValue !== 'object').map(([key, fieldValue]) => (
        <div key={key}>
          <dt className="text-muted-foreground">{labels[key] || label(key).replace(/ id$/, '')}</dt>
          <dd className="whitespace-pre-wrap break-words tabular-nums">{/^\d{4}-\d\d-\d\d$/.test(String(fieldValue)) ? formatDate(fieldValue) : String(fieldValue)}</dd>
        </div>
      ))}
    </dl>
  );
}
