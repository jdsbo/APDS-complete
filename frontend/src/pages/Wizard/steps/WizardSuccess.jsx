import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button.jsx';
import { IconCheck } from '../../../icons/index.jsx';
import layoutStyles from './StepLayout.module.css';

/*
 * Post-commit success card. Auto-navigates to /dashboard?persona=<id> after
 * 2000ms; user can also click the CTA to skip the wait.
 */
export function WizardSuccess({ persona }) {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => {
      navigate(`/dashboard?persona=${persona.id}`);
    }, 2000);
    return () => clearTimeout(timer);
  }, [persona, navigate]);

  return (
    <div className={layoutStyles.successCard}>
      <IconCheck size={72} color="var(--stress-calm)" title="Persona created" />
      <h2>Persona created</h2>
      <p>Your "{persona.name}" persona is ready.</p>
      <Button
        variant="primary"
        onClick={() => navigate(`/dashboard?persona=${persona.id}`)}
      >
        Open dashboard
      </Button>
    </div>
  );
}
