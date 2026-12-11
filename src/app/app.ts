import { Component } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LABS } from './labs/lab-registry';
import {
  CatSidebar,
  CatSidebarBody,
  CatSidebarHeader,
  CatSidebarHeading,
  CatSidebarItem,
  CatSidebarLabel,
  CatSidebarSection,
} from './ui/catalyst/sidebar';
import { CatSidebarLayout } from './ui/catalyst/sidebar-layout';

@Component({
  selector: 'app-root',
  imports: [
    NgTemplateOutlet,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    CatSidebarLayout,
    CatSidebar,
    CatSidebarHeader,
    CatSidebarBody,
    CatSidebarSection,
    CatSidebarHeading,
    CatSidebarItem,
    CatSidebarLabel,
  ],
  templateUrl: './app.html',
})
export class App {
  protected readonly labs = LABS;
}
