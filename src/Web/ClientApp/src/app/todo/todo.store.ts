import { computed, inject } from '@angular/core';
import { signalStore, withState, withMethods, withComputed, patchState, withHooks } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { pipe, switchMap, tap, catchError, of } from 'rxjs';
import {
  TodoListsClient,
  TodoItemsClient,
  TodoListDto,
  TodoItemDto,
  LookupDto,
  CreateTodoListCommand,
  UpdateTodoListCommand,
  CreateTodoItemCommand,
  UpdateTodoItemCommand,
  UpdateTodoItemDetailCommand
} from '../web-api-client';

type TodoState = {
  lists: TodoListDto[];
  priorityLevels: LookupDto[];
  selectedListId: number | null;
  selectedItemId: number | null;
  isLoading: boolean;
  newListEditor: { title?: string; error?: string };
  listOptionsEditor: { id?: number; title?: string };
  itemDetailsEditor: Partial<TodoItemDto>;
};

const initialState: TodoState = {
  lists: [],
  priorityLevels: [],
  selectedListId: null,
  selectedItemId: null,
  isLoading: false,
  newListEditor: {},
  listOptionsEditor: {},
  itemDetailsEditor: {}
};

export const TodoStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  
  withComputed(({ lists, selectedListId, selectedItemId }) => ({
    selectedList: computed(() => 
      lists().find(l => l.id === selectedListId()) ?? null
    ),
    selectedItem: computed(() => {
      const list = lists().find(l => l.id === selectedListId());
      return list?.items?.find(i => i.id === selectedItemId()) ?? null;
    })
  })),
  
  withMethods((store, listsClient = inject(TodoListsClient), itemsClient = inject(TodoItemsClient)) => ({
    
    // Load initial data
    loadLists: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { isLoading: true })),
        switchMap(() => listsClient.getTodoLists()),
        tap(result => patchState(store, {
          lists: result.lists,
          priorityLevels: result.priorityLevels,
          selectedListId: result.lists[0]?.id ?? null,
          isLoading: false
        })),
        catchError(error => {
          console.error(error);
          patchState(store, { isLoading: false });
          return of(null);
        })
      )
    ),
    
    // List operations
    selectList(listId: number) {
      patchState(store, { selectedListId: listId });
    },
    
    setNewListTitle(title: string) {
      patchState(store, { newListEditor: { title, error: undefined } });
    },
    
    clearNewListEditor() {
      patchState(store, { newListEditor: {} });
    },
    
    createList: rxMethod<CreateTodoListCommand>(
      pipe(
        switchMap(command => listsClient.createTodoList(command)),
        tap(newId => {
          const newList = new TodoListDto({ 
            id: newId, 
            title: store.newListEditor().title ?? '', 
            items: [] 
          });
          patchState(store, {
            lists: [...store.lists(), newList],
            selectedListId: newId,
            newListEditor: {}
          });
        }),
        catchError(error => {
          const errors = JSON.parse(error.response)?.errors;
          const titleError = errors?.Title?.[0];
          patchState(store, { 
            newListEditor: { 
              ...store.newListEditor(), 
              error: titleError 
            } 
          });
          return of(null);
        })
      )
    ),
    
    setListOptionsEditor(list: TodoListDto) {
      patchState(store, {
        listOptionsEditor: { id: list.id, title: list.title }
      });
    },
    
    clearListOptionsEditor() {
      patchState(store, { listOptionsEditor: {} });
    },
    
    updateList: rxMethod<{ id: number; command: UpdateTodoListCommand }>(
      pipe(
        switchMap(({ id, command }) => listsClient.updateTodoList(id, command)),
        tap(() => {
          const editor = store.listOptionsEditor();
          const updatedLists = store.lists().map(list => {
            if (list.id === editor.id) {
              const updated = new TodoListDto(list);
              updated.title = editor.title;
              return updated;
            }
            return list;
          });
          patchState(store, {
            lists: updatedLists,
            listOptionsEditor: {}
          });
        }),
        catchError(error => {
          console.error(error);
          return of(null);
        })
      )
    ),
    
    deleteList: rxMethod<number>(
      pipe(
        switchMap(id => listsClient.deleteTodoList(id).pipe(
          switchMap(() => of(id))
        )),
        tap((deletedId) => {
          const remaining = store.lists().filter(l => l.id !== deletedId);
          patchState(store, {
            lists: remaining,
            selectedListId: remaining[0]?.id ?? null
          });
        }),
        catchError(error => {
          console.error(error);
          return of(null);
        })
      )
    ),
    
    // Item operations
    selectItem(itemId: number | null) {
      patchState(store, { selectedItemId: itemId });
    },
    
    addItem() {
      const selectedList = store.selectedList();
      if (!selectedList) return;
      
      const newItem = new TodoItemDto({
        id: 0,
        listId: selectedList.id,
        priority: store.priorityLevels()[0]?.id ?? 0,
        title: '',
        done: false
      });
      
      const updatedList = new TodoListDto(selectedList);
      updatedList.items = [...(selectedList.items ?? []), newItem];
      
      const updatedLists = store.lists().map(list =>
        list.id === selectedList.id ? updatedList : list
      );
      
      patchState(store, { 
        lists: updatedLists,
        selectedItemId: 0
      });
    },
    
    updateItemLocally(item: TodoItemDto) {
      const updatedLists = store.lists().map(list => {
        if (list.id === item.listId) {
          const updatedList = new TodoListDto(list);
          updatedList.items = list.items?.map(i => i.id === item.id ? item : i);
          return updatedList;
        }
        return list;
      });
      patchState(store, { lists: updatedLists });
    },
    
    createItem: rxMethod<CreateTodoItemCommand>(
      pipe(
        switchMap(command => itemsClient.createTodoItem(command).pipe(
          switchMap(newId => of({ newId, command }))
        )),
        tap(({ newId, command }) => {
          const updatedLists = store.lists().map(list => {
            if (list.id === command.listId) {
              const updatedList = new TodoListDto(list);
              updatedList.items = list.items?.map(item => {
                if (item.id === 0) {
                  const updated = new TodoItemDto(item);
                  updated.id = newId;
                  return updated;
                }
                return item;
              });
              return updatedList;
            }
            return list;
          });
          patchState(store, { lists: updatedLists, selectedItemId: null });
        }),
        catchError(error => {
          console.error(error);
          return of(null);
        })
      )
    ),
    
    updateItemOnServer: rxMethod<{ id: number; command: UpdateTodoItemCommand }>(
      pipe(
        switchMap(({ id, command }) => itemsClient.updateTodoItem(id, command)),
        tap(() => {
          patchState(store, { selectedItemId: null });
        }),
        catchError(error => {
          console.error(error);
          return of(null);
        })
      )
    ),
    
    setItemDetailsEditor(item: TodoItemDto) {
      patchState(store, { itemDetailsEditor: { ...item } });
    },
    
    clearItemDetailsEditor() {
      patchState(store, { itemDetailsEditor: {} });
    },
    
    updateItemDetails: rxMethod<{ id: number; command: UpdateTodoItemDetailCommand }>(
      pipe(
        switchMap(({ id, command }) => itemsClient.updateTodoItemDetail(id, command)),
        tap(() => {
          const editor = store.itemDetailsEditor();
          const selectedItem = store.selectedItem();
          if (!selectedItem) return;
          
          let updatedLists = store.lists();
          
          // If moving to a different list
          if (selectedItem.listId !== editor.listId) {
            updatedLists = updatedLists.map(list => {
              const updatedList = new TodoListDto(list);
              // Remove from old list
              if (list.id === selectedItem.listId) {
                updatedList.items = list.items?.filter(i => i.id !== selectedItem.id);
                return updatedList;
              }
              // Add to new list
              if (list.id === editor.listId) {
                const movedItem = new TodoItemDto(selectedItem);
                movedItem.listId = editor.listId ?? selectedItem.listId;
                updatedList.items = [...(list.items ?? []), movedItem];
                return updatedList;
              }
              return list;
            });
          }
          
          // Update item properties
          updatedLists = updatedLists.map(list => {
            if (list.id === (editor.listId ?? selectedItem.listId)) {
              const updatedList = new TodoListDto(list);
              updatedList.items = list.items?.map(item => {
                if (item.id === selectedItem.id) {
                  const updated = new TodoItemDto(item);
                  updated.priority = editor.priority ?? item.priority;
                  updated.note = editor.note ?? item.note;
                  return updated;
                }
                return item;
              });
              return updatedList;
            }
            return list;
          });
          
          patchState(store, {
            lists: updatedLists,
            itemDetailsEditor: {}
          });
        }),
        catchError(error => {
          console.error(error);
          return of(null);
        })
      )
    ),
    
    deleteItem: rxMethod<TodoItemDto>(
      pipe(
        switchMap(item => {
          if (item.id === 0) {
            // Just remove locally
            return of({ item, serverDeleted: false });
          }
          return itemsClient.deleteTodoItem(item.id).pipe(
            switchMap(() => of({ item, serverDeleted: true }))
          );
        }),
        tap((result) => {
          if (!result) return;
          const { item } = result;
          const updatedLists = store.lists().map(list => {
            if (list.id === item.listId) {
              const updatedList = new TodoListDto(list);
              updatedList.items = list.items?.filter(i => i.id !== item.id);
              return updatedList;
            }
            return list;
          });
          patchState(store, { lists: updatedLists });
        }),
        catchError(error => {
          console.error(error);
          return of(null);
        })
      )
    ),
    
    remainingItems(list: TodoListDto): number {
      return list.items.filter(t => !t.done).length;
    }
  })),
  
  withHooks({
    onInit(store) {
      store.loadLists();
    }
  })
);
