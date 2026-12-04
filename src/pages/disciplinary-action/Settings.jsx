import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableHead, TableHeader, TableRow, TableBody, TableCell } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Card } from '@/components/ui/card';
import { configuration, tabs, parentTab, conditionalFields } from './configuration';
import { disciplinaryService } from '@/api/disciplinary.service';

function Group({ tab }) {
  const [, refresh] = useState(0);
  const [all, setAll] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    disciplinaryService
      .configuration(controller.signal)
      .then((response) => {
        const records = response?.map?.((record) => ({
          id: record.config_key,
          tab: record.config_group,
          name: record.config_value_json?.name || record.config_key,
          code: record.config_key,
          description: record.config_value_json?.description || '',
          active: Boolean(record.is_active),
          order: record.display_order,
          implementation: Boolean(record.config_value_json?.requiresImplementation),
          final: Boolean(record.config_value_json?.isFinalOutcome),
          fields: record.config_value_json?.requiredFields || [],
          days: record.config_value_json?.targetDays,
          basis: record.config_value_json?.basis,
          parent: record.config_value_json?.parent || '',
        }));
        setAll(records?.length ? records : configuration());
      })
      .catch(() => setAll(configuration()))
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);
  const parents = all.filter((r) => r.tab === parentTab[tab] && (tab !== tabs[4] || r.name !== 'Others'));
  const [parent, setParent] = useState(parents[0]?.id || ''),
    [search, setSearch] = useState(''),
    [sort, setSort] = useState('Display order'),
    [form, setForm] = useState(null),
    [message, setMessage] = useState('');
  const decisions = tab === tabs[3],
    sla = tab === tabs[7];
  const rows = all
    .filter(
      (r) =>
        r.tab === tab &&
        (!parentTab[tab] || r.parent === parent) &&
        (r.name + ' ' + r.code + ' ' + r.description).toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === 'Display order'
        ? a.order - b.order
        : sort === 'Name descending'
          ? b.name.localeCompare(a.name)
          : a.name.localeCompare(b.name),
    );
  const update = (k, v) => setForm({ ...form, [k]: v });
  function save(row) {
    try {
      const value = {
        name: row.name,
        description: row.description,
        descriptions: row.descriptions || [],
        requiresImplementation: Boolean(row.implementation),
        isFinalOutcome: Boolean(row.final),
        requiredFields: row.fields || [],
        targetDays: Number(row.days || 0),
        basis: row.basis === 'Working days' ? 'WORKING' : 'CALENDAR',
        parent: row.parent || '',
      };
      disciplinaryService
        .saveConfiguration({ group: tab, key: row.code, value, active: Boolean(row.active), order: Number(row.order) })
        .then(() => {
          setAll((previous) => [...previous.filter((item) => item.id !== row.code), { ...row, id: row.code, tab }]);
          refresh((n) => n + 1);
          setForm(null);
          setMessage(row.name + ' saved.');
        })
        .catch((e) => setMessage(e.message || 'Unable to save configuration.'));
    } catch (e) {
      setMessage(e.message);
    }
  }
  return (
    <Card className="space-y-4 p-5">
      {loading && <p role="status">Loading configuration…</p>}
      <div className="flex flex-wrap items-end gap-3">
        {parentTab[tab] && (
          <label>
            {parentTab[tab]}
            <select
              className="block rounded border p-2"
              value={parent}
              onChange={(e) => {
                setParent(e.target.value);
                setForm(null);
              }}
            >
              {parents.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Search
          <Input value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label>
          Sort
          <select className="block rounded border p-2" value={sort} onChange={(e) => setSort(e.target.value)}>
            {['Display order', 'Name ascending', 'Name descending'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <Button
          onClick={() => {
            setMessage('');
            setForm({
              name: '',
              code: '',
              description: '',
              order: rows.length + 1,
              active: true,
              parent,
              implementation: true,
              final: true,
              days: 7,
              basis: 'Calendar days',
              fields: [],
              event: 'Report submitted',
            });
          }}
        >
          Add
        </Button>
      </div>
      {form && (
        <form
          className="grid gap-3 rounded border p-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            save(form);
          }}
        >
          {Object.entries({
            name: decisions ? 'Decision Name' : 'Name',
            code: decisions ? 'Decision Code' : 'Code',
            description: 'Description',
            order: 'Display Order',
            ...(sla ? { days: 'Target turnaround in days' } : {}),
          }).map(([k, label]) => (
            <label key={k}>
              {label}
              <Input
                type={['order', 'days'].includes(k) ? 'number' : 'text'}
                required={k !== 'description'}
                value={form[k]}
                onChange={(e) => update(k, e.target.value)}
              />
            </label>
          ))}
          {tab === tabs[8] && (
            <label>
              Notification event
              <select value={form.event || form.name} onChange={(e) => update('event', e.target.value)}>
                <option>Report submitted</option>
                <option>Manager decision</option>
              </select>
            </label>
          )}
          {sla && (
            <label>
              Day basis
              <select value={form.basis} onChange={(e) => update('basis', e.target.value)}>
                <option>Calendar days</option>
                <option>Working days</option>
              </select>
              <small className="block">Working days are Monday to Friday.</small>
            </label>
          )}
          {decisions && (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={form.implementation}
                  onChange={(e) => update('implementation', e.target.checked)}
                />{' '}
                Requires Implementation Tracking
              </label>
              <label>
                <input type="checkbox" checked={form.final} onChange={(e) => update('final', e.target.checked)} /> Is Final
                Outcome
              </label>
              {conditionalFields.map((f) => (
                <label key={f}>
                  <input
                    type="checkbox"
                    checked={(form.fields || []).includes(f)}
                    onChange={(e) =>
                      update('fields', e.target.checked ? [...(form.fields || []), f] : form.fields.filter((x) => x !== f))
                    }
                  />{' '}
                  Requires {f}
                </label>
              ))}
            </>
          )}
          <div className="flex gap-2">
            <Button>Save</Button>
            <Button type="button" variant="outline" onClick={() => setForm(null)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      <p role="status">{message}</p>
      <Table>
        <TableHeader>
          <TableRow>
            {[
              decisions ? 'Decision Name' : 'Name',
              decisions ? 'Decision Code' : 'Code',
              'Description',
              'Active Status',
              ...(decisions ? ['Requires Implementation', 'Is Final Outcome'] : []),
              ...(sla ? ['Target'] : []),
              'Display Order',
              'Action',
            ].map((h) => (
              <TableHead key={h}>{h}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id}>
              {[
                r.name,
                r.code,
                r.description,
                r.active ? 'Active' : 'Inactive',
                ...(decisions ? [r.implementation ? 'Yes' : 'No', r.final ? 'Yes' : 'No'] : []),
                ...(sla ? [r.days + ' ' + r.basis] : []),
                r.order,
              ].map((v, i) => (
                <TableCell key={i}>{v}</TableCell>
              ))}
              <TableCell>
                <Button
                  variant="outline"
                  onClick={() => {
                    setForm(r);
                    setMessage('');
                  }}
                >
                  Edit
                </Button>
                <Button variant="ghost" onClick={() => save({ ...r, active: !r.active })}>
                  {r.active ? 'Deactivate' : 'Activate'}
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!rows.length && <p>No matching options.</p>}
    </Card>
  );
}
export default function Settings() {
  const [tab, setTab] = useState(tabs[0]);
  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="flex h-auto flex-wrap justify-start">
        {tabs.map((t) => (
          <TabsTrigger key={t} value={t}>
            {t}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={tab}>
        <Group key={tab} tab={tab} />
      </TabsContent>
    </Tabs>
  );
}
