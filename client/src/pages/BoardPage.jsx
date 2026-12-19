import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DndContext, DragOverlay, PointerSensor, closestCorners, useSensor, useSensors,
} from '@dnd-kit/core';
import { api, errorMessage } from '../api/client';
import { connectSocket } from '../api/socket';
import { applyMove, cardKey, computeMove } from '../lib/board';
import Column from '../components/Column';
import { CardBody } from '../components/CardItem';
import CardModal from '../components/CardModal';
import SidePanel from '../components/SidePanel';

export default function BoardPage() {
  const id = Number(useParams().id);
  const qc = useQueryClient();
  const [openCard, setOpenCard] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [filter, setFilter] = useState('');
  const [newList, setNewList] = useState('');
  const [live, setLive] = useState(false);

  const boardKey = ['board', id];
  const board = useQuery({ queryKey: boardKey, queryFn: () => api.get(`/boards/${id}`).then((r) => r.data) });

  // Real-time: any change on the board makes every open client refetch.
  useEffect(() => {
    const socket = connectSocket();
    socket.on('connect', () => { setLive(true); socket.emit('board:join', id); });
    socket.on('disconnect', () => setLive(false));
    socket.on('connect_error', () => setLive(false));
    socket.on('board:changed', () => {
      qc.invalidateQueries({ queryKey: boardKey });
      qc.invalidateQueries({ queryKey: ['activity', id] });
      qc.invalidateQueries({ queryKey: ['card'] });
    });
    return () => {
      if (socket.connected) socket.emit('board:leave', id);
      socket.disconnect();
    };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const invalidate = () => qc.invalidateQueries({ queryKey: boardKey });

  const move = useMutation({
    mutationFn: ({ cardId, listId, position }) => api.patch(`/cards/${cardId}/move`, { listId, position }),
    onError: invalidate,
    onSettled: () => qc.invalidateQueries({ queryKey: ['activity', id] }),
  });
  const addCard = useMutation({ mutationFn: ({ listId, title }) => api.post(`/lists/${listId}/cards`, { title }), onSuccess: invalidate });
  const addList = useMutation({ mutationFn: (title) => api.post(`/boards/${id}/lists`, { title }), onSuccess: () => { setNewList(''); invalidate(); } });
  const renameList = useMutation({ mutationFn: ({ listId, title }) => api.patch(`/lists/${listId}`, { title }), onSuccess: invalidate });
  const deleteList = useMutation({ mutationFn: (listId) => api.delete(`/lists/${listId}`), onSuccess: invalidate });

  const lists = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!board.data || !q) return board.data?.lists ?? [];
    return board.data.lists.map((l) => ({
      ...l,
      cards: l.cards.filter((c) => c.title.toLowerCase().includes(q) || c.labels.some((x) => x.toLowerCase().includes(q))),
    }));
  }, [board.data, filter]);

  const activeCard = useMemo(
    () => board.data?.lists.flatMap((l) => l.cards).find((c) => cardKey(c.id) === activeId),
    [board.data, activeId],
  );

  function onDragEnd({ active, over }) {
    setActiveId(null);
    if (!over) return;
    const cardId = Number(String(active.id).slice(5));
    const target = computeMove(board.data.lists, cardId, String(over.id));
    if (!target) return;
    // Optimistic update so the card lands instantly; the server then confirms.
    qc.setQueryData(boardKey, (old) => ({ ...old, lists: applyMove(old.lists, cardId, target.listId, target.position) }));
    move.mutate({ cardId, ...target });
  }

  if (board.isLoading) return <p className="center muted">Loading board…</p>;
  if (board.isError) {
    return (
      <div className="center">
        <p className="error">{errorMessage(board.error)}</p>
        <Link to="/">Back to boards</Link>
      </div>
    );
  }

  const isAdmin = board.data.role !== 'MEMBER';

  return (
    <div className="page board-page">
      <header className="topbar">
        <Link to="/" className="brand">TaskFlow</Link>
        <h2>{board.data.title}</h2>
        <span className={`live ${live ? 'on' : ''}`}>{live ? 'Live' : 'Offline'}</span>
        <span className="spacer" />
        <input className="search" type="search" placeholder="Filter by title or label" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </header>

      <div className="board-layout">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={({ active }) => setActiveId(active.id)}
          onDragCancel={() => setActiveId(null)}
          onDragEnd={onDragEnd}
        >
          <div className="columns">
            {lists.map((list) => (
              <Column
                key={list.id}
                list={list}
                canManage={isAdmin}
                onOpen={setOpenCard}
                onAddCard={(listId, title) => addCard.mutate({ listId, title })}
                onRename={(listId, title) => renameList.mutate({ listId, title })}
                onDelete={(listId) => deleteList.mutate(listId)}
              />
            ))}
            {isAdmin && (
              <form className="column new-list" onSubmit={(e) => { e.preventDefault(); if (newList.trim()) addList.mutate(newList.trim()); }}>
                <input placeholder="Add a list" value={newList} onChange={(e) => setNewList(e.target.value)} maxLength={80} />
              </form>
            )}
          </div>
          <DragOverlay>{activeCard ? <div className="card overlay"><CardBody card={activeCard} /></div> : null}</DragOverlay>
        </DndContext>

        <SidePanel board={board.data} canInvite={isAdmin} />
      </div>

      {openCard && (
        <CardModal cardId={openCard} boardId={id} members={board.data.members} onClose={() => setOpenCard(null)} />
      )}
    </div>
  );
}
