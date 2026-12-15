import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, DatePicker, DynamicTable, EmptyState, Heading, Inline, Link, Lozenge, SectionMessage,
  Spinner, Stack, Tab, TabList, TabPanel, Tabs, Text, TextArea, Textfield, UserPicker, User, Tag, TagGroup,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const LABEL = {
  supported: { text: 'Supported', appearance: 'success' },
  partly: { text: 'Partly', appearance: 'moved' },
  no_evidence_found: { text: 'No evidence found', appearance: 'default' },
  not_trackable: { text: 'Not trackable here', appearance: 'inprogress' },
};

const KIND = { work_item: 'Jira item', pull_request: 'Pull request', review: 'Review', commit: 'Commit', page: 'Confluence page', comment: 'Comment' };

function ClaimRow({ c }) {
  const l = LABEL[c.label];
  return (
    <Box padding="space.150" backgroundColor="elevation.surface.raised" xcss={{ borderRadius: 'border.radius', boxShadow: 'elevation.shadow.raised' }}>
      <Stack space="space.075">
        <Inline space="space.100" alignBlock="center">
          <Lozenge appearance={l.appearance} isBold={c.label === 'supported'}>{l.text}</Lozenge>
          <Text weight="medium">{c.claim.text}</Text>
        </Inline>
        <Text size="small" color="color.text.subtle">{c.why}</Text>
        {c.evidence.slice(0, 2).map((e) => (
          <Text key={e.id} size="small">
            {KIND[e.kind] || e.kind}: <Link href={e.url} openNewTab>{e.title}</Link>
            {e.owner ? ` (${e.owner})` : ''}
          </Text>
        ))}
      </Stack>
    </Box>
  );
}

function MyUpdate({ data, onSaved }) {
  const [text, setText] = useState((data.mine && data.mine.text) || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const mine = data.mine;
  if (!data.team) return <EmptyState header="No sprint set up yet" description="Your instructor or TA sets up the team and sprint dates first." />;

  const submit = async () => {
    setBusy(true); setErr(null);
    const res = await invoke('submitUpdate', { text });
    setBusy(false);
    if (res.error) setErr(res.error); else onSaved(res);
  };

  const needsWork = mine ? mine.preview.filter((c) => c.label === 'no_evidence_found' || c.label === 'partly') : [];
  return (
    <Stack space="space.200">
      <Heading size="small">What did you work on in {data.team.sprint.name}?</Heading>
      <Text color="color.text.subtle">Write it the way you would in a standup. Mention Jira keys or PR numbers if you know them. Meetings and helping teammates count too.</Text>
      <TextArea value={text} onChange={(e) => setText(e.target.value)} placeholder="Built the menu API (CAMPUS-12), reviewed Priya's login PR, wrote the setup guide in Confluence..." />
      <Inline space="space.100">
        <Button appearance="primary" onClick={submit} isDisabled={busy || text.trim().length < 10}>{mine ? 'Update and re-check' : 'Submit and check'}</Button>
        {busy && <Spinner size="small" />}
      </Inline>
      {err && <SectionMessage appearance="error"><Text>{err}</Text></SectionMessage>}
      {mine && (
        <Stack space="space.150">
          {needsWork.length > 0 && (
            <SectionMessage appearance="information" title={`${needsWork.length} claim${needsWork.length > 1 ? 's' : ''} could use evidence`}>
              <Text>Link the Jira item to your PR, or add the key to your commit message, so your work shows up. Work that really happens off-tool is fine as it is.</Text>
            </SectionMessage>
          )}
          {mine.preview.map((c) => <ClaimRow key={c.claim.id} c={c} />)}
        </Stack>
      )}
    </Stack>
  );
}

function TeamView({ data, setData }) {
  const [busy, setBusy] = useState(false);
  const report = data.report;
  const run = async (deep) => {
    setBusy(true);
    const r = await invoke('runCheck', { deep });
    setBusy(false);
    if (!r.error) setData({ ...data, report: r });
  };
  const rows = report
    ? report.rows.map((r) => ({
        key: r.member.id,
        cells: [
          { key: 'who', content: <User accountId={r.member.id} /> },
          { key: 'upd', content: r.wroteUpdate ? <Lozenge appearance="success">Yes</Lozenge> : <Lozenge>Not yet</Lozenge> },
          { key: 'sup', content: <Text>{r.summary.supported} supported, {r.summary.partly} partly, {r.summary.noEvidence} none, {r.summary.notTrackable} off-tool</Text> },
          { key: 'inv', content: r.invisible.length ? <TagGroup>{r.invisible.slice(0, 3).map((i) => <Tag key={i.id} text={KIND[i.kind]} />)}</TagGroup> : <Text>-</Text> },
        ],
      }))
    : [];
  return (
    <Stack space="space.200">
      <Inline space="space.100" alignBlock="center">
        <Button appearance="primary" onClick={() => run(false)} isDisabled={busy}>Check evidence</Button>
        <Button onClick={() => run(true)} isDisabled={busy || !data.team.spaceId}>Deep check (comments and commits)</Button>
        {busy && <Spinner size="small" />}
      </Inline>
      <Text size="small" color="color.text.subtle">Members are listed by name, not ranked. "No evidence found" means the tools show nothing, not that the work didn't happen.</Text>
      {report && report.teamNotes.map((n) => <SectionMessage key={n} appearance="information"><Text>{n}</Text></SectionMessage>)}
      {report && report.rows.filter((r) => r.quiet).map((r) => (
        <SectionMessage key={r.member.id} appearance="warning" title={`Check in with ${r.member.name}?`}>
          <Text>{r.quiet.message}</Text>
          <Text>Suggested message: "{r.quiet.suggestedTeamMessage}"</Text>
        </SectionMessage>
      ))}
      {report && <DynamicTable head={{ cells: [{ key: 'who', content: 'Member' }, { key: 'upd', content: 'Update' }, { key: 'sup', content: 'Claims' }, { key: 'inv', content: 'Unclaimed work' }] }} rows={rows} />}
      {report && report.rows.map((r) => (
        <Stack key={r.member.id} space="space.100">
          <Heading size="xsmall">{r.member.name}</Heading>
          {r.checked.length ? r.checked.map((c) => <ClaimRow key={c.claim.id} c={c} />) : <Text color="color.text.subtle">No update submitted.</Text>}
          {r.invisible.length > 0 && <Text size="small">Not mentioned but found: {r.invisible.map((i) => i.title).join('; ')}</Text>}
        </Stack>
      ))}
      {report && report.notes && report.notes.length > 0 && (
        <SectionMessage appearance="warning" title="Some data couldn't be read"><Text>{report.notes.join(' | ')}</Text></SectionMessage>
      )}
    </Stack>
  );
}

function Setup({ data, setData }) {
  const t = data.team || { members: [], sprint: {} };
  const [members, setMembers] = useState(t.members);
  const [name, setName] = useState(t.sprint.name || 'Sprint 1');
  const [from, setFrom] = useState(t.sprint.from || '');
  const [to, setTo] = useState(t.sprint.to || '');
  const [spaceId, setSpaceId] = useState(t.spaceId || '');
  const [msg, setMsg] = useState(null);
  const save = async () => {
    const r = await invoke('saveTeam', { members, sprint: { name, from, to }, spaceId: spaceId || null });
    setMsg(r.error || 'Saved.');
    if (!r.error) setData({ ...data, team: r.team });
  };
  return (
    <Stack space="space.150">
      <UserPicker label="Team members" name="members" isMulti defaultValue={members.map((m) => m.id)}
        onChange={(users) => setMembers([].concat(users || []).map((u) => ({ id: u.id, name: u.name })))} />
      <Textfield label="Sprint name" value={name} onChange={(e) => setName(e.target.value)} />
      <Inline space="space.200">
        <DatePicker name="from" label="From" value={from} onChange={setFrom} />
        <DatePicker name="to" label="To" value={to} onChange={setTo} />
      </Inline>
      <Textfield label="Jira space ARI for deep checks (optional)" value={spaceId} onChange={(e) => setSpaceId(e.target.value)} />
      <Button appearance="primary" onClick={save}>Save team and sprint</Button>
      {msg && <Text>{msg}</Text>}
    </Stack>
  );
}

function App() {
  const [data, setData] = useState(null);
  useEffect(() => { invoke('bootstrap').then(setData); }, []);
  if (!data) return <Spinner size="large" />;
  return (
    <Tabs id="fair-share">
      <TabList>
        <Tab>My update</Tab>
        {data.admin && <Tab>Team view</Tab>}
        {data.admin && <Tab>Setup</Tab>}
      </TabList>
      <TabPanel><Box padding="space.200"><MyUpdate data={data} onSaved={(mine) => setData({ ...data, mine })} /></Box></TabPanel>
      {data.admin && <TabPanel><Box padding="space.200">{data.team ? <TeamView data={data} setData={setData} /> : <Text>Set up the team first.</Text>}</Box></TabPanel>}
      {data.admin && <TabPanel><Box padding="space.200"><Setup data={data} setData={setData} /></Box></TabPanel>}
    </Tabs>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
