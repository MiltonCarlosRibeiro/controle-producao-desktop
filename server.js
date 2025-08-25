const express = require('express');
const path = require('path');
const admin = require('firebase-admin');

// Middleware para permitir que o servidor entenda JSON
const app = express();
app.use(express.json());

const serviceAccount = require('./serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});
const db = admin.firestore();
console.log('Conexão com Firebase iniciada...');

const port = 3000;

app.use(express.static(path.join(__dirname, 'public')));

// --- ROTAS DAS PÁGINAS ---
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'views', 'index.html')));
app.get('/project/:id', (req, res) => res.sendFile(path.join(__dirname, 'views', 'project.html')));
app.get('/project/:id/tracking', (req, res) => res.sendFile(path.join(__dirname, 'views', 'tracking.html')));

// --- ROTAS DA API (CRUD) ---

// LER (Read) - Lista de Projetos
app.get('/api/projects', async (req, res) => {
  try {
    const snapshot = await db.collection('projects').get();
    const projects = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json(projects);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// LER (Read) - Itens de um Projeto
app.get('/api/project/:id/items', async (req, res) => {
    try {
        const assembliesSnapshot = await db.collection('projects').doc(req.params.id).collection('assemblies').get();
        let allItems = [];
        for (const assemblyDoc of assembliesSnapshot.docs) {
            const itemsSnapshot = await assemblyDoc.ref.collection('items').get();
            allItems = allItems.concat(itemsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        }
        res.json(allItems.sort((a, b) => a.id.localeCompare(b.id)));
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// LER (Read) - Dados de Acompanhamento
app.get('/api/project/:id/tracking-data', async (req, res) => {
    try {
        const assembliesSnapshot = await db.collection('projects').doc(req.params.id).collection('assemblies').get();
        const assembliesData = [];
        for (const assemblyDoc of assembliesSnapshot.docs) {
            const itemsSnapshot = await assemblyDoc.ref.collection('items').get();
            const items = itemsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            assembliesData.push({
                id: assemblyDoc.id,
                ...assemblyDoc.data(),
                items: items.sort((a, b) => a.id.localeCompare(b.id))
            });
        }
        res.json(assembliesData.sort((a, b) => (a.assemblyOrder || 0) - (b.assemblyOrder || 0)));
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// CRIAR (Create) - Novo Item
app.post('/api/project/:projectId/assembly/:assemblyId/items', async (req, res) => {
    try {
        const { projectId, assemblyId } = req.params;
        const { id, ...itemData } = req.body; // Separa o ID do resto dos dados
        if (!id) {
            return res.status(400).json({ error: 'O código do item (ID) é obrigatório.' });
        }
        // Usa o código fornecido como ID do documento
        const docRef = db.collection('projects').doc(projectId).collection('assemblies').doc(assemblyId).collection('items').doc(id);
        await docRef.set(itemData);
        res.status(201).json({ id: id, ...itemData });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// ATUALIZAR (Update) - Item Existente
app.put('/api/project/:projectId/assembly/:assemblyId/item/:itemId', async (req, res) => {
    try {
        const { projectId, assemblyId, itemId } = req.params;
        const updatedData = req.body;
        await db.collection('projects').doc(projectId).collection('assemblies').doc(assemblyId).collection('items').doc(itemId).update(updatedData);
        res.status(200).json({ id: itemId, ...updatedData });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// EXCLUIR (Delete) - Item
app.delete('/api/project/:projectId/assembly/:assemblyId/item/:itemId', async (req, res) => {
    try {
        const { projectId, assemblyId, itemId } = req.params;
        await db.collection('projects').doc(projectId).collection('assemblies').doc(assemblyId).collection('items').doc(itemId).delete();
        res.status(200).json({ message: 'Item excluído com sucesso' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});


app.listen(port, () => {
  console.log(`Servidor a rodar! Aceda em http://localhost:${port}`);
});
