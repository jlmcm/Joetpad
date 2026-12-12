import {Chat} from './app/plugins/chat';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(window.coods ? Chat : App, appConfig).catch(error => console.error(error));
