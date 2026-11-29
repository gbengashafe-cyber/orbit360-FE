import { Check } from 'lucide-react';
export function Stepper({ steps, current, onRevisit }) {
  return (
    <nav aria-label="Form progress">
      <ol className="grid grid-cols-2 gap-y-3 sm:flex">
        {steps.map((name, index) => (
          <li key={name} className="flex min-w-0 flex-1 items-center">
            <button
              type="button"
              aria-current={index === current ? 'step' : undefined}
              disabled={index >= current}
              onClick={() => onRevisit(index)}
              className="flex items-center gap-2 rounded-sm text-left text-sm focus-visible:outline-primary"
            >
              <span
                className={
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ' +
                  (index <= current ? 'border-primary bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')
                }
              >
                {index < current ? <Check size={15} aria-label="Completed" /> : index + 1}
              </span>
              <span className={index === current ? 'font-semibold' : ''}>{name}</span>
            </button>
            {index < steps.length - 1 && <span aria-hidden="true" className="mx-3 hidden h-px flex-1 bg-border sm:block" />}
          </li>
        ))}
      </ol>
    </nav>
  );
}
