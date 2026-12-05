import { useId, useState, type FormEvent } from 'react';
import { buildTools, recommendBuildTool, type BuildContext, type BuildTool } from '../../project/buildTool';

interface Props {
  goal: string;
  initialName?: string;
  context: BuildContext;
  experience?: string;
  busy: boolean;
  onConfirm: (tool: BuildTool) => void;
  onCancel?: () => void;
}

export function BuildToolPicker({ goal, initialName = '', context, experience = '', busy, onConfirm, onCancel }: Props) {
  const id = useId();
  const predefined = buildTools.find((tool) => tool === initialName);
  const [name, setName] = useState(predefined || (initialName ? 'Another tool' : ''));
  const [custom, setCustom] = useState(predefined ? '' : initialName);
  const [repository, setRepository] = useState(context);
  const [skill, setSkill] = useState(experience);
  const [help, setHelp] = useState(false);
  const [needContext, setNeedContext] = useState(false);
  const selected = name === 'Another tool' ? custom.trim() : name;
  const recommendation = recommendBuildTool(goal, skill, repository);

  function askForHelp() {
    setHelp(true);
    const atUnknown = recommendBuildTool(goal, skill, repository).name;
    const alternatives = repository === 'unknown'
      ? [recommendBuildTool(goal, skill || 'beginner', 'existing').name, recommendBuildTool(goal, skill || 'beginner', 'new').name]
      : skill ? [] : [recommendBuildTool(goal, 'beginner', repository).name, recommendBuildTool(goal, 'advanced', repository).name];
    setNeedContext(alternatives.some((tool) => tool !== atUnknown));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!busy && selected) onConfirm({ name: selected, context: repository });
  }

  return <form className="journey-tool-form" onSubmit={submit}>
    <fieldset disabled={busy}>
      <legend>Which AI tool will you use to build this project?</legend>
      <p>Choose the tool you’ll paste the instructions into.</p>
      <div className="journey-tool-options">
        {[...buildTools, 'Another tool'].map((tool) => <label key={tool} data-selected={name === tool}>
          <input type="radio" name={id} checked={name === tool} onChange={() => setName(tool)} />{tool}
        </label>)}
      </div>
      {name === 'Another tool' && <label>Tool name<input value={custom} maxLength={60} required onChange={(event) => setCustom(event.target.value)} /></label>}
      {help && needContext && <label>Which starting point best describes you?
        <select defaultValue="" onChange={(event) => {
          if (!event.target.value) return;
          const [nextContext, nextSkill] = event.target.value.split(':');
          setRepository(nextContext as BuildContext);
          setSkill(nextSkill || experience);
          setNeedContext(false);
        }}>
          <option value="" disabled>Choose a starting point</option>
          {(repository === 'unknown' || repository === 'existing') && <>
            <option value="existing:beginner">I have code and want help editing it</option>
            <option value="existing:advanced">I have a codebase and can work with it</option>
          </>}
          {(repository === 'unknown' || repository === 'new') && <>
            <option value="new:beginner">I’m starting fresh and prefer a visual tool</option>
            <option value="new:advanced">I’m starting fresh and comfortable with code</option>
          </>}
          <option value={repository + ':' + skill}>Use what Tavo knows so far</option>
        </select>
      </label>}
      {help && !needContext && <div className="journey-tip" role="status">
        <p><strong>Tavo recommends {recommendation.name}</strong></p>
        <p>{recommendation.reason}</p>
        <button type="button" onClick={() => setName(recommendation.name)}>Select {recommendation.name}</button>
      </div>}
      <div className="journey-actions">
        {onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
        {!help && <button type="button" onClick={askForHelp}>Help me choose</button>}
        <button type="submit" className="journey-primary" disabled={!selected}>Confirm build tool</button>
      </div>
    </fieldset>
  </form>;
}
