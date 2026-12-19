import { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { cardKey, listKey } from '../lib/board';
import CardItem from './CardItem';

export default function Column({ list, canManage, onOpen, onAddCard, onRename, onDelete }) {
  const { setNodeRef, isOver } = useDroppable({ id: listKey(list.id) });
  const [title, setTitle] = useState('');

  return (
    <section className={`column ${isOver ? 'over' : ''}`}>
      <header>
        <h3>{list.title} <span className="count">{list.cards.length}</span></h3>
        {canManage && (
          <span className="col-actions">
            <button className="ghost" onClick={() => { const t = prompt('Rename list', list.title); if (t?.trim()) onRename(list.id, t.trim()); }}>Rename</button>
            <button className="ghost danger" onClick={() => { if (confirm(`Delete "${list.title}" and its cards?`)) onDelete(list.id); }}>Delete</button>
          </span>
        )}
      </header>

      <SortableContext items={list.cards.map((c) => cardKey(c.id))} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className="cards">
          {list.cards.map((card) => <CardItem key={card.id} card={card} onOpen={onOpen} />)}
        </ul>
      </SortableContext>

      <form className="add-card" onSubmit={(e) => { e.preventDefault(); if (title.trim()) { onAddCard(list.id, title.trim()); setTitle(''); } }}>
        <input placeholder="Add a card" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
      </form>
    </section>
  );
}
