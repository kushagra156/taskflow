const { app, prisma, request, resetDb, register } = require('./helpers');

let owner, member, outsider, board;

beforeAll(async () => {
  await resetDb();
  owner = await register('owner');
  member = await register('member');
  outsider = await register('outsider');
  const res = await request(app).post('/api/boards').set(owner.auth).send({ title: 'Sprint' });
  board = res.body;
});
afterAll(() => prisma.$disconnect());

const getBoard = () => request(app).get(`/api/boards/${board.id}`).set(owner.auth).then((r) => r.body);

describe('boards and RBAC', () => {
  test('new board has three default lists and an owner', async () => {
    const b = await getBoard();
    expect(b.role).toBe('OWNER');
    expect(b.lists.map((l) => l.title)).toEqual(['To Do', 'In Progress', 'Done']);
  });

  test('non-members cannot see the board', async () => {
    const res = await request(app).get(`/api/boards/${board.id}`).set(outsider.auth);
    expect(res.status).toBe(404);
  });

  test('owner invites a member by email; unknown email gives 404', async () => {
    const ok = await request(app)
      .post(`/api/boards/${board.id}/members`).set(owner.auth)
      .send({ email: 'member@test.dev', role: 'MEMBER' });
    expect(ok.status).toBe(201);
    const missing = await request(app)
      .post(`/api/boards/${board.id}/members`).set(owner.auth)
      .send({ email: 'ghost@test.dev' });
    expect(missing.status).toBe(404);
  });

  test('member cannot add lists, invite people or delete the board', async () => {
    const list = await request(app).post(`/api/boards/${board.id}/lists`).set(member.auth).send({ title: 'X' });
    expect(list.status).toBe(403);
    const invite = await request(app)
      .post(`/api/boards/${board.id}/members`).set(member.auth).send({ email: 'outsider@test.dev' });
    expect(invite.status).toBe(403);
    const del = await request(app).delete(`/api/boards/${board.id}`).set(member.auth);
    expect(del.status).toBe(403);
  });

  test('members can create cards and comment', async () => {
    const b = await getBoard();
    const card = await request(app)
      .post(`/api/lists/${b.lists[0].id}/cards`).set(member.auth).send({ title: 'Write tests' });
    expect(card.status).toBe(201);
    const comment = await request(app)
      .post(`/api/cards/${card.body.id}/comments`).set(member.auth).send({ text: 'On it' });
    expect(comment.status).toBe(201);
  });

  test('assignee must belong to the board', async () => {
    const b = await getBoard();
    const cardId = b.lists[0].cards[0].id;
    const bad = await request(app).patch(`/api/cards/${cardId}`).set(owner.auth).send({ assigneeId: outsider.user.id });
    expect(bad.status).toBe(400);
    const good = await request(app).patch(`/api/cards/${cardId}`).set(owner.auth).send({ assigneeId: member.user.id, labels: ['urgent'] });
    expect(good.status).toBe(200);
  });

  test('moving a card reorders and renumbers both lists', async () => {
    let b = await getBoard();
    const [todo, doing] = b.lists;
    for (const title of ['B', 'C']) {
      await request(app).post(`/api/lists/${todo.id}/cards`).set(owner.auth).send({ title });
    }
    b = await getBoard();
    const cardC = b.lists[0].cards.find((c) => c.title === 'C');

    const res = await request(app)
      .patch(`/api/cards/${cardC.id}/move`).set(owner.auth).send({ listId: doing.id, position: 0 });
    expect(res.status).toBe(200);

    b = await getBoard();
    expect(b.lists[1].cards.map((c) => c.title)).toEqual(['C']);
    expect(b.lists[0].cards.map((c) => c.position)).toEqual([0, 1]);
  });

  test('cannot move a card to a list on another board', async () => {
    const other = await request(app).post('/api/boards').set(owner.auth).send({ title: 'Other' });
    const ob = await request(app).get(`/api/boards/${other.body.id}`).set(owner.auth);
    const b = await getBoard();
    const res = await request(app)
      .patch(`/api/cards/${b.lists[0].cards[0].id}/move`).set(owner.auth)
      .send({ listId: ob.body.lists[0].id, position: 0 });
    expect(res.status).toBe(400);
  });

  test('search finds cards by text and label', async () => {
    const byText = await request(app).get(`/api/boards/${board.id}/search?q=write`).set(owner.auth);
    expect(byText.body).toHaveLength(1);
    const byLabel = await request(app).get(`/api/boards/${board.id}/search?label=urgent`).set(owner.auth);
    expect(byLabel.body).toHaveLength(1);
  });

  test('activity log records actions', async () => {
    const res = await request(app).get(`/api/boards/${board.id}/activity`).set(owner.auth);
    expect(res.body.length).toBeGreaterThan(3);
  });

  test('owner can delete the board', async () => {
    const res = await request(app).delete(`/api/boards/${board.id}`).set(owner.auth);
    expect(res.status).toBe(204);
  });
});
