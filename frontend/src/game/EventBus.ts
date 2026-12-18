import Phaser from 'phaser';

/** Single bridge between Phaser and React. Phaser never calls the API. */
export const EventBus = new Phaser.Events.EventEmitter();
