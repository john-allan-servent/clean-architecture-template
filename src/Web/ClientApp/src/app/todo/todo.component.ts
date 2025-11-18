import { Component, TemplateRef, inject } from '@angular/core';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { TodoStore } from './todo.store';
import { 
  TodoListDto, 
  TodoItemDto, 
  UpdateTodoListCommand, 
  UpdateTodoItemCommand,
  CreateTodoListCommand,
  CreateTodoItemCommand,
  UpdateTodoItemDetailCommand
} from '../web-api-client';

@Component({
  selector: 'app-todo-component',
  standalone: false,
  styleUrls: ['./todo.component.scss'],
  template: `
    <h1>Todo</h1>

    <p>This is a complex todo list component.</p>
    @if(!store.lists().length && store.isLoading()){
    <p><em>Loading...</em></p>
    }
    @else{
    <div>
      <div class="row">
        <div class="col-sm-4">
          <div class="clearfix">
            <h2 class="float-start">Lists</h2>
            <button class="btn btn-default float-end" title="New List..." (click)="showNewListModal(newListModalTemplate)">
              <i class="bi bi-journal-plus"></i>
            </button>
          </div>
          <ul class="list-group">
            @for (list of store.lists(); track list.id; let i = $index) {
            <li class="list-group-item" [ngClass]="{ 'active': store.selectedList()?.id === list.id }" (click)="store.selectList(list.id!)">
              <div class="clearfix">
                <div class="float-start">
                  {{ list.title }}
                </div>
                <div class="float-end text-right">
                  <span class="badge badge-light">{{ store.remainingItems(list) }}</span>
                </div>
              </div>
            </li>
            }
          </ul>
        </div>
        @if (store.selectedList(); as selectedList) {
        <div class="col-sm-8">
          <div class="clearfix">
            <h2 class="float-start">{{ selectedList.title }}</h2>
            <button id="listOptions" class="btn btn-default float-end" title="List Options..."
              (click)="showListOptionsModal(listOptionsModalTemplate)">
              <i class="bi bi-three-dots-vertical"></i>
            </button>
          </div>
          <ul id="todo-items" class="list-group mb-2">
            @for (item of selectedList.items; track item.id;let i = $index) {
            <li class="list-group-item">
              <div class="d-flex">
                <div class="todo-item-checkbox">
                  <input type="checkbox" [(ngModel)]="item.done" (change)="updateItem(item)" />
                </div>
                <div class="flex-fill">
                  @if(store.selectedItemId() === item.id){
                  <input id="{{ 'itemTitle' + i }}" type="text" class="form-control item-input-control"
                    [(ngModel)]="item.title" (keyup.enter)="updateItem(item, true)" (blur)="updateItem(item)"
                    autofocus="autofocus" maxlength="200" />
                  }
                  @else {
                  <div class="todo-item-title" [ngClass]="{ 'done-todo': item.done }"
                    (click)="editItem(item, 'itemTitle' + i)" class="form-control item-input-control">
                    <span>{{ item.title }}</span>
                  </div>
                  }
                </div>
                <div class="todo-item-commands">
                  @if(item.id != 0){
                  <button (click)="showItemDetailsModal(itemDetailsModalTemplate, item)" class="btn btn-default btn-xs"
                    role="button">
                    <i class="bi bi-three-dots-vertical"></i>
                  </button>
                  }
                </div>
              </div>
            </li>
            }
            <li class="list-group-item" (click)="addItem()">
              <button class="btn btn-default">Add Item...</button>
            </li>
          </ul>
        </div>
        }
      </div>
    </div>
    }

    <ng-template #listOptionsModalTemplate>
      <div class="modal-header">
        <h4 class="modal-title pull-left">List Options</h4>
        <button type="button" class="close btn-close pull-right" aria-label="Close" (click)="listOptionsModalRef?.hide()">
          <span aria-hidden="true" class="visually-hidden">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label for="inputListTitle">Title</label>
          <input type="text" class="form-control" id="inputListTitle" placeholder="List name..."
            [(ngModel)]="store.listOptionsEditor().title" (keyup.enter)="updateListOptions()" maxlength="200" />
        </div>
      </div>
      <div class="modal-footer">
        <div class="clearfix">
          <div class="float-start">
            <button class="btn btn-default text-danger" (click)="confirmDeleteList(deleteListModalTemplate)">Delete</button>
          </div>
          <div class="float-end">
            <button class="btn btn-default" (click)="listOptionsModalRef?.hide()">Cancel</button>
            <button class="btn btn-primary" (click)="updateListOptions()">Update</button>
          </div>
        </div>
      </div>
    </ng-template>

    <ng-template #itemDetailsModalTemplate>
      <div class="modal-header">
        <h4 class="modal-title pull-left">Item Details</h4>
        <button type="button" class="close btn-close pull-right" aria-label="Close" (click)="itemDetailsModalRef?.hide()">
          <span aria-hidden="true" class="visually-hidden">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <div class="form">
          <div class="form-group">
            <label for="list">List</label>
            <select class="form-control" [(ngModel)]="store.itemDetailsEditor().listId">
              @for (list of store.lists(); track list.id) {
              <option [ngValue]="list.id">{{ list.title }}</option>
              }
            </select>
          </div>
          <div class="form-group">
            <label for="priority">Priority</label>
            <select class="form-control" [(ngModel)]="store.itemDetailsEditor().priority">
              @for (level of store.priorityLevels(); track level.id) {
              <option [ngValue]="level.id">{{ level.title }}</option>
              }
            </select>
          </div>
          <div class="form-group">
            <label for="note">Note</label>
            <textarea id="note" class="form-control" rows="3" [(ngModel)]="store.itemDetailsEditor().note"></textarea>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <div class="clearfix">
          <div class="float-start">
            <button class="btn btn-default text-danger" (click)="deleteItem()">Delete</button>
          </div>
          <div class="float-end">
            <button class="btn btn-default" (click)="itemDetailsModalRef?.hide()">Cancel</button>
            <button class="btn btn-primary" (click)="updateItemDetails()">Update</button>
          </div>
        </div>
      </div>
    </ng-template>

    <ng-template #deleteListModalTemplate>
      <div class="modal-header">
        <h4 class="modal-title pull-left">Delete "{{ store.selectedList()?.title }}"?</h4>
        <button type="button" class="close btn-close pull-right" aria-label="Close" (click)="deleteListModalRef?.hide()">
          <span aria-hidden="true" class="visually-hidden">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <p>All items will be permanently deleted. </p>
      </div>
      <div class="modal-footer clearfix">
        <div class="float-end">
          <button type="button" class="btn btn-default" (click)="deleteListModalRef?.hide()">Cancel</button>
          <button type="button" class="btn btn-danger" (click)="deleteListConfirmed()">Delete</button>
        </div>
      </div>
    </ng-template>

    <ng-template #newListModalTemplate>
      <div class="modal-header">
        <h4 class="modal-title pull-left">New List</h4>
        <button type="button" class="close btn-close pull-right" aria-label="Close" (click)="newListCancelled()">
          <span aria-hidden="true" class="visually-hidden">&times;</span>
        </button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label for="title">Title</label>
          <input type="text" class="form-control" id="title" placeholder="List title..." 
            [(ngModel)]="store.newListEditor().title"
            [ngClass]="{ 'is-invalid': store.newListEditor().error }" 
            (keyup.enter)="addList()" maxlength="200" />
          @if(store.newListEditor().error){
          <div class="invalid-feedback">
            {{ store.newListEditor().error }}
          </div>
          }
        </div>
      </div>
      <div class="modal-footer clearfix">
        <div class="float-end">
          <button class="btn btn-default" (click)="newListCancelled()">Cancel</button>
          <button class="btn btn-primary" (click)="addList()">Create</button>
        </div>
      </div>
    </ng-template>
  `
})
export class TodoComponent {
  readonly store = inject(TodoStore);
  private modalService = inject(BsModalService);

  newListModalRef?: BsModalRef;
  listOptionsModalRef?: BsModalRef;
  deleteListModalRef?: BsModalRef;
  itemDetailsModalRef?: BsModalRef;

  // Lists
  showNewListModal(template: TemplateRef<any>): void {
    this.newListModalRef = this.modalService.show(template);
    setTimeout(() => document.getElementById('title')?.focus(), 250);
  }

  newListCancelled(): void {
    this.newListModalRef?.hide();
    this.store.clearNewListEditor();
  }

  addList(): void {
    const title = this.store.newListEditor().title;
    if (!title) return;
    
    const command = new CreateTodoListCommand({ title });
    this.store.createList(command);
    this.newListModalRef?.hide();
  }

  showListOptionsModal(template: TemplateRef<any>) {
    const selectedList = this.store.selectedList();
    if (!selectedList) return;
    
    this.store.setListOptionsEditor(selectedList);
    this.listOptionsModalRef = this.modalService.show(template);
  }

  updateListOptions() {
    const selectedList = this.store.selectedList();
    const editor = this.store.listOptionsEditor();
    if (!selectedList || !editor.id || !editor.title) return;
    
    const command = new UpdateTodoListCommand({ id: editor.id, title: editor.title });
    this.store.updateList({ id: editor.id, command });
    this.listOptionsModalRef?.hide();
  }

  confirmDeleteList(template: TemplateRef<any>) {
    this.listOptionsModalRef?.hide();
    this.deleteListModalRef = this.modalService.show(template);
  }

  deleteListConfirmed(): void {
    const selectedList = this.store.selectedList();
    if (!selectedList?.id) return;
    
    this.store.deleteList(selectedList.id);
    this.deleteListModalRef?.hide();
  }

  // Items
  showItemDetailsModal(template: TemplateRef<any>, item: TodoItemDto): void {
    this.store.setItemDetailsEditor(item);
    this.itemDetailsModalRef = this.modalService.show(template);
  }

  updateItemDetails(): void {
    const selectedItem = this.store.selectedItem();
    const editor = this.store.itemDetailsEditor();
    if (!selectedItem?.id) return;
    
    const command = new UpdateTodoItemDetailCommand({
      listId: editor.listId,
      priority: editor.priority,
      note: editor.note
    });
    this.store.updateItemDetails({ id: selectedItem.id, command });
    this.itemDetailsModalRef?.hide();
  }

  addItem() {
    this.store.addItem();
    const selectedList = this.store.selectedList();
    if (!selectedList?.items) return;
    
    const index = selectedList.items.length - 1;
    setTimeout(() => {
      this.store.selectItem(0);
      document.getElementById('itemTitle' + index)?.focus();
    }, 100);
  }

  editItem(item: TodoItemDto, inputId: string): void {
    this.store.selectItem(item.id ?? null);
    setTimeout(() => document.getElementById(inputId)?.focus(), 100);
  }

  updateItem(item: TodoItemDto, pressedEnter: boolean = false): void {
    const isNewItem = item.id === 0;

    if (!item.title?.trim()) {
      this.deleteItem();
      return;
    }

    if (item.id === 0) {
      const selectedList = this.store.selectedList();
      if (!selectedList?.id) return;
      
      const command = new CreateTodoItemCommand({ 
        title: item.title, 
        listId: selectedList.id 
      });
      this.store.createItem(command);
    } else {
      const command = new UpdateTodoItemCommand({ 
        id: item.id,
        title: item.title, 
        done: item.done 
      });
      this.store.updateItemOnServer({ id: item.id, command });
    }

    if (isNewItem && pressedEnter) {
      setTimeout(() => this.addItem(), 250);
    }
  }

  deleteItem() {
    const selectedItem = this.store.selectedItem();
    if (!selectedItem) return;
    
    if (this.itemDetailsModalRef) {
      this.itemDetailsModalRef.hide();
    }

    this.store.deleteItem(selectedItem);
  }
}
