import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { cardKey, dueState } from '../lib/board';

export const labelColor = (label) => {
  let h = 0;
  for (const ch of label) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 55% 40%)`;
};

export function CardBody({ card }) {
  const due = dueState(card.dueDate);
  return (
    <>
      {card.labels?.length > 0 && (
        <div className="labels">
          {card.labels.map((l) => (
            <span key={l} className="label" style={{ background: labelColor(l) }}>{l}</span>
          ))}
        </div>
      )}
      <p className="card-title">{card.title}</p>
      <div className="card-meta">
        {card.dueDate && (
          <span className={`due ${due}`}>{new Date(card.dueDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
        )}
        {card._count?.comments > 0 && <span>{card._count.comments} comments</span>}
        {card.assignee && <span className="avatar" title={card.assignee.name}>{card.assignee.name[0].toUpperCase()}</span>}
      </div>
    </>
  );
}

export default function CardItem({ card, onOpen }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: cardKey(card.id) });
  return (
    <li
      ref={setNodeRef}
      className={`card ${isDragging ? 'dragging' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      onClick={() => onOpen(card.id)}
      {...attributes}
      {...listeners}
    >
      <CardBody card={card} />
    </li>
  );
}
