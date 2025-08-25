document.addEventListener('DOMContentLoaded', () => {
    const pathParts = window.location.pathname.split('/');
    const projectId = pathParts.find(part => part.startsWith('NS'));
    
    if (projectId) {
        document.getElementById('project-id').textContent = projectId;
        loadTrackingData(projectId);
    }

    const modal = document.getElementById('item-modal');
    const addItemBtn = document.getElementById('add-item-btn');
    const cancelBtn = document.getElementById('cancel-btn');
    const itemForm = document.getElementById('item-form');
    const tableBody = document.getElementById('tracking-table-body');
    const itemCodeInput = document.getElementById('item-code');

    // Abre o modal para adicionar um novo item
    addItemBtn.addEventListener('click', () => {
        itemForm.reset();
        document.getElementById('modal-title').textContent = 'Adicionar Novo Item';
        document.getElementById('item-id').value = ''; 
        itemCodeInput.disabled = false; // Permite editar o código ao adicionar
        
        const firstAssemblyRow = document.querySelector('tr.assembly-row');
        if(firstAssemblyRow) {
            document.getElementById('assembly-id').value = firstAssemblyRow.dataset.assemblyId;
        } else {
            alert("Crie um conjunto primeiro!");
            return;
        }
        modal.style.display = 'flex';
    });

    // Fecha o modal
    const closeModal = () => modal.style.display = 'none';
    cancelBtn.addEventListener('click', closeModal);
    window.addEventListener('click', (event) => {
        if (event.target == modal) closeModal();
    });

    // Lida com o envio do formulário (Criar ou Atualizar)
    itemForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const itemId = document.getElementById('item-id').value;
        const assemblyId = document.getElementById('assembly-id').value;
        const itemCode = itemCodeInput.value;

        const itemData = {
            descricao: document.getElementById('item-description').value,
            status: document.getElementById('item-status').value,
            startDate: document.getElementById('item-start-date').value,
            endDate: document.getElementById('item-end-date').value,
        };

        // Se for um novo item, o ID é o código que o utilizador digitou.
        const effectiveItemId = itemId || itemCode;
        if (!effectiveItemId) {
            alert("O código do item é obrigatório.");
            return;
        }

        const url = itemId 
            ? `/api/project/${projectId}/assembly/${assemblyId}/item/${effectiveItemId}` // Atualizar
            : `/api/project/${projectId}/assembly/${assemblyId}/items`; // Criar
        
        const method = itemId ? 'PUT' : 'POST';

        // Para criar, enviamos o ID no corpo do pedido
        if (!itemId) {
            itemData.id = itemCode;
        }

        try {
            const response = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(itemData)
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Falha ao salvar o item.');
            }
            
            closeModal();
            loadTrackingData(projectId); // Recarrega a tabela
        } catch (error) {
            console.error('Erro ao salvar:', error);
            alert(`Não foi possível salvar o item: ${error.message}`);
        }
    });

    // Lida com cliques de Editar e Excluir na tabela
    tableBody.addEventListener('click', async (event) => {
        const target = event.target;
        const itemRow = target.closest('tr[data-item-id]');
        if (!itemRow) return;

        const { projectId, assemblyId, itemId } = itemRow.dataset;

        // Ação de Excluir
        if (target.classList.contains('delete-btn') || target.closest('.delete-btn')) {
            if (confirm(`Tem a certeza que deseja excluir o item ${itemId}?`)) {
                try {
                    const response = await fetch(`/api/project/${projectId}/assembly/${assemblyId}/item/${itemId}`, {
                        method: 'DELETE'
                    });
                    if (!response.ok) throw new Error('Falha ao excluir.');
                    loadTrackingData(projectId);
                } catch (error) {
                    console.error('Erro ao excluir:', error);
                    alert('Não foi possível excluir o item.');
                }
            }
        }

        // Ação de Editar
        if (target.classList.contains('edit-btn') || target.closest('.edit-btn')) {
            document.getElementById('modal-title').textContent = `Editar Item: ${itemId}`;
            document.getElementById('item-id').value = itemId;
            document.getElementById('assembly-id').value = assemblyId;
            itemCodeInput.value = itemRow.cells[0].textContent;
            itemCodeInput.disabled = true; // Não permite editar o código
            document.getElementById('item-description').value = itemRow.cells[1].textContent;
            document.getElementById('item-status').value = itemRow.cells[2].textContent;
            document.getElementById('item-start-date').value = itemRow.cells[3].textContent;
            document.getElementById('item-end-date').value = itemRow.cells[4].textContent;
            modal.style.display = 'flex';
        }
    });
});

// Função principal para carregar e renderizar os dados
async function loadTrackingData(projectId) {
    const tableBody = document.getElementById('tracking-table-body');
    try {
        const response = await fetch(`/api/project/${projectId}/tracking-data`);
        if (!response.ok) throw new Error('Erro na rede.');
        const assemblies = await response.json();
        
        tableBody.innerHTML = ''; 

        if (assemblies.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6">Nenhum conjunto ou item encontrado.</td></tr>';
        } else {
            assemblies.forEach(assembly => {
                const assemblyRow = `
                    <tr class="assembly-row" data-assembly-id="${assembly.id}">
                        <td colspan="2"><strong>${assembly.id}</strong></td>
                        <td colspan="2"><strong>${assembly.assemblyDescription || ''}</strong></td>
                        <td><span class="status finalizado">${assembly.assemblyStatus || ''}</span></td>
                        <td></td>
                    </tr>
                `;
                tableBody.insertAdjacentHTML('beforeend', assemblyRow);

                assembly.items.forEach(item => {
                    const itemRow = `
                        <tr data-project-id="${projectId}" data-assembly-id="${assembly.id}" data-item-id="${item.id}">
                            <td>${item.id}</td>
                            <td>${item.descricao || ''}</td>
                            <td>${item.status || ''}</td>
                            <td>${item.startDate || ''}</td>
                            <td>${item.endDate || ''}</td>
                            <td class="actions-column">
                                <button class="icon-btn edit-btn"><i class="fa-solid fa-pencil"></i></button>
                                <button class="icon-btn delete-btn"><i class="fa-solid fa-trash"></i></button>
                            </td>
                        </tr>
                    `;
                    tableBody.insertAdjacentHTML('beforeend', itemRow);
                });
            });
        }
    } catch (error) {
        console.error('Erro ao carregar dados:', error);
        tableBody.innerHTML = '<tr><td colspan="6" style="color:var(--color-danger);">Não foi possível carregar os dados.</td></tr>';
    }
}
