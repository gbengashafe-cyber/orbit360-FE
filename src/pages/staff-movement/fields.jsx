import Combobox from '@/components/shared/combobox';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { FormField, formatDate, DatePicker } from '@/components/system';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { label, display } from './contract';
export function Field({ name, title, value, onChange, options, type = 'text', error, disabled = false, required = false }) {
  const id = 'sm-' + name,
    props = { id, disabled, value: value ?? '', onChange: (e) => onChange(e.target.value), 'aria-invalid': !!error };
  const fieldLabel = title || label(name).replace(/ id$/, '');
  const empty =
    {
      departmentId: 'No departments configured.',
      positionId: 'No positions available for this department.',
      designationId: 'No designations available for this department.',
      managerId: 'No eligible managers found.',
      branchId: 'No branches configured.',
      locationId: 'No locations configured.',
      gradeId: 'No grades configured.',
      costCentreId: 'No cost centres configured.',
      legalEntityId: 'No legal entities configured.',
    }[name] || 'No matching records.';
  const items = options?.map((x) =>
    typeof x === 'object' ? { id: String(x.id), name: x.name } : { id: String(x), name: label(x) },
  );
  const selected = value == null ? '' : String(value);
  const placeholder = 'Select ' + fieldLabel.toLowerCase();
  return (
    <FormField
      hint={items && !items.length ? empty : undefined}
      label={title || label(name).replace(/ id$/, '')}
      htmlFor={id}
      error={error}
      required={required}
    >
      {options ? (
        name.endsWith('Id') || items.length > 12 ? (
          <Combobox
            id={id}
            disabled={disabled}
            invalid={!!error}
            localSearch
            items={items}
            value={selected}
            getValue={(x) => x.id}
            getLabel={(x) => x.name}
            onSelect={(x) => onChange(x.id)}
            placeholder={placeholder}
            searchPlaceholder={'Search ' + fieldLabel.toLowerCase()}
            emptyText={empty}
          />
        ) : (
          <Select value={selected} disabled={disabled} onValueChange={onChange}>
            <SelectTrigger id={id} aria-invalid={!!error}>
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
              {items.map((x) => (
                <SelectItem key={x.id} value={x.id}>
                  {x.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )
      ) : type === 'date' ? (
        <DatePicker id={id} value={value || ''} onChange={onChange} disabled={disabled} />
      ) : type === 'textarea' ? (
        <Textarea {...props} maxLength={4000} />
      ) : (
        <Input {...props} type={type} />
      )}
    </FormField>
  );
}
export function Comparison({ source = {}, target = {}, o }) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-left text-sm">
        <thead>
          <tr>
            {['Assignment', 'Current', 'Proposed'].map((t) => (
              <th className="p-2" key={t}>
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[
            'departmentId',
            'designationId',
            'positionId',
            'managerId',
            'gradeId',
            'branchId',
            'locationId',
            'costCentreId',
            'legalEntityId',
          ].map((k) => (
            <tr className="border-t" key={k}>
              <th className="p-2 font-medium">{label(k).replace(/ id$/, '')}</th>
              {[source, target].map((x, i) => (
                <td className="p-2" key={i}>
                  {x[k.replace(/Id$/, 'Name')] || display(k, x[k], o)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Facts({ values, o, showMissing = false }) {
  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      {Object.entries(values || {})
        .filter(([k, v]) => (v == null ? showMissing : typeof v !== 'object') && k !== 'documentIds')
        .map(([k, v]) => (
          <div key={k}>
            <dt className="text-muted-foreground">{label(k).replace(/ id$/, '')}</dt>
            <dd className="whitespace-pre-wrap break-words">
              {/^\d{4}-\d\d-\d\d$/.test(String(v)) ? formatDate(v) : display(k, v, o)}
            </dd>
          </div>
        ))}
    </dl>
  );
}
