/**
 * @fileoverview Mis Aventuras (Task Manager)
 * Estilo Gamificado Neo-Brutalista usando Canvas Confetti
 */

// --- MODELO ---
class Task {
    constructor(text) {
        this.id = Date.now().toString();
        this.text = text;
        this.completed = false;
        
        // Estilos aleatorios para las notas 🎨
        const colors = ['var(--note-yellow)', 'var(--note-pink)', 'var(--note-green)', 'var(--note-blue)', 'var(--note-orange)'];
        this.color = colors[Math.floor(Math.random() * colors.length)];
        
        // Rotación ligera aleatoria (-3 a 3 grados)
        const rot = Math.floor(Math.random() * 6) - 3;
        this.rotation = `${rot}deg`;
    }
}

class TaskModel {
    constructor() {
        this.tasks = JSON.parse(localStorage.getItem('brutal_tareas')) || [];
        this.events = new EventTarget();
    }

    _commit(tasks) {
        this.tasks = tasks;
        localStorage.setItem('brutal_tareas', JSON.stringify(tasks));
        this.events.dispatchEvent(new Event('tasksChanged'));
    }

    addTask(text) {
        this._commit([...this.tasks, new Task(text)]);
    }

    editTask(id, text) {
        const updated = this.tasks.map(task => 
            task.id === id ? { ...task, text: text } : task
        );
        this._commit(updated);
    }

    toggleTask(id, callback) {
        const updated = this.tasks.map(task => {
            if (task.id === id) {
                const wasCompleted = task.completed;
                if (!wasCompleted && callback) callback(); // Llamar callback (confetti) si se acaba de marcar completado
                return { ...task, completed: !task.completed };
            }
            return task;
        });
        this._commit(updated);
    }

    deleteTask(id) {
        this._commit(this.tasks.filter(t => t.id !== id));
    }

    clearCompleted() {
        this._commit(this.tasks.filter(t => !t.completed));
    }

    getTasks(filter = 'all') {
        let result = this.tasks;
        if (filter === 'active') result = result.filter(t => !t.completed);
        if (filter === 'completed') result = result.filter(t => t.completed);
        
        // Orden inverso (nuevas primero)
        return result.slice().reverse();
    }
    
    getStats() {
        return {
            total: this.tasks.length,
            completed: this.tasks.filter(t => t.completed).length,
            pending: this.tasks.filter(t => !t.completed).length
        };
    }
}

// --- VISTA ---
class TaskView {
    constructor() {
        this.form = document.getElementById('task-form');
        this.input = document.getElementById('task-input');
        this.grid = document.getElementById('task-grid');
        this.counter = document.getElementById('counter');
        this.clearBtn = document.getElementById('clear-btn');
        this.filterBtns = document.querySelectorAll('.filter-btn');
        
        // Modal
        this.modal = document.getElementById('modal-overlay');
        this.modalCancelBtn = document.getElementById('modal-cancel');
        this.modalConfirmBtn = document.getElementById('modal-confirm');
        this.taskToDelete = null;

        this.currentFilter = 'all';
    }

    // Callbacks a enlazar
    bindAddTask(handler) {
        this.form.addEventListener('submit', event => {
            event.preventDefault();
            const text = this.input.value.trim();
            if (text) {
                handler(text);
                this.input.value = '';
            }
        });
    }

    bindToggleTask(handler) {
        this.grid.addEventListener('change', event => {
            if (event.target.type === 'checkbox') {
                const id = event.target.closest('.note-card').dataset.id;
                
                // Función de confeti para pasar al manejador
                const launchConfetti = () => {
                    const rect = event.target.getBoundingClientRect();
                    confetti({
                        particleCount: 80,
                        spread: 60,
                        origin: {
                            x: (rect.left + rect.width / 2) / window.innerWidth,
                            y: (rect.top + rect.height / 2) / window.innerHeight
                        },
                        colors: ['#FFE566', '#FF9CEE', '#A1F2B0', '#9DE1FE']
                    });
                };
                
                handler(id, launchConfetti);
            }
        });
    }

    bindDeleteTask(handler) {
        this.grid.addEventListener('click', event => {
            if (event.target.closest('.delete-btn')) {
                const id = event.target.closest('.note-card').dataset.id;
                this.taskToDelete = id;
                this.modal.classList.remove('hidden');
            }
        });

        this.modalCancelBtn.addEventListener('click', () => {
            this.modal.classList.add('hidden');
        });

        this.modalConfirmBtn.addEventListener('click', () => {
            if (this.taskToDelete) {
                handler(this.taskToDelete);
                this.modal.classList.add('hidden');
            }
        });
    }

    bindEditTask(handler) {
        this.grid.addEventListener('click', event => {
            if (event.target.closest('.edit-btn')) {
                const card = event.target.closest('.note-card');
                const id = card.dataset.id;
                const textContainer = card.querySelector('.note-text');
                const currentText = textContainer.innerText;

                // Reemplazamos el contenedor por un textarea
                textContainer.innerHTML = `<textarea class="edit-input" rows="3">${this._escapeHtml(currentText)}</textarea>`;
                const input = textContainer.querySelector('.edit-input');
                input.focus();
                
                // Convertir botón en botón de guardar temporalmente
                const editBtn = card.querySelector('.edit-btn');
                editBtn.innerHTML = '💾';
                editBtn.classList.replace('edit-btn', 'save-btn');

                const save = () => {
                    handler(id, input.value.trim() || currentText);
                };

                input.addEventListener('blur', save); // Si hace click fuera, se guarda
            }
        });
    }

    bindClearCompleted(handler) {
        this.clearBtn.addEventListener('click', () => {
            confetti({ particleCount: 150, zIndex: 2000 });
            handler();
        });
    }

    bindFilters(handler) {
        this.filterBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.filterBtns.forEach(b => b.classList.remove('active'));
                const target = e.target.closest('.filter-btn');
                target.classList.add('active');
                this.currentFilter = target.dataset.filter;
                handler(this.currentFilter);
            });
        });
    }

    displayTasks(tasks, stats) {
        this.grid.innerHTML = '';

        // UI Stats
        if(stats.pending === 0 && stats.total > 0) {
            this.counter.innerHTML = `¡Eres increíble! 🌟 Tareas fulminadas.`;
        } else {
            this.counter.textContent = `${stats.pending} misiones pendientes`;
        }
        
        this.clearBtn.style.display = stats.completed > 0 ? 'block' : 'none';

        if (tasks.length === 0) {
            this.grid.innerHTML = `
                <div class="empty-state">
                    <span>👻</span>
                    ¡Nada por aquí!<br> Añade misiones y veamos qué pasa.
                </div>
            `;
            return;
        }

        tasks.forEach(task => {
            const div = document.createElement('div');
            div.className = `note-card ${task.completed ? 'completed' : ''}`;
            div.dataset.id = task.id;
            div.style.backgroundColor = task.color;
            div.style.transform = `rotate(${task.rotation})`;

            div.innerHTML = `
                <div class="note-header">
                    <input type="checkbox" class="brutal-checkbox" ${task.completed ? 'checked' : ''}>
                    <div class="note-actions">
                        <button class="edit-btn" title="Editar">✏️</button>
                        <button class="delete-btn" title="Destruir">🗑️</button>
                    </div>
                </div>
                <div class="note-text">${this._escapeHtml(task.text)}</div>
            `;
            this.grid.appendChild(div);
        });
    }
    
    _escapeHtml(str) {
        return (str || '').toString().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
    }
}

// --- CONTROLADOR ---
class TaskController {
    constructor(model, view) {
        this.model = model;
        this.view = view;

        this.model.events.addEventListener('tasksChanged', () => {
            this._refreshList();
        });

        this.view.bindAddTask(text => this.model.addTask(text));
        this.view.bindDeleteTask(id => this.model.deleteTask(id));
        this.view.bindToggleTask((id, confettiCb) => this.model.toggleTask(id, confettiCb));
        this.view.bindEditTask((id, text) => this.model.editTask(id, text));
        this.view.bindClearCompleted(() => this.model.clearCompleted());
        this.view.bindFilters(() => this._refreshList());

        this._refreshList();
    }

    _refreshList() {
        const tasks = this.model.getTasks(this.view.currentFilter);
        const stats = this.model.getStats();
        this.view.displayTasks(tasks, stats);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new TaskController(new TaskModel(), new TaskView());
});
