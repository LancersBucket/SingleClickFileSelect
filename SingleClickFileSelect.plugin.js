/**
 * @name SingleClickFileSelect
 * @displayName SingleClickFileSelect
 * @description Changes the file select in the Attach Button to a single click instead of a double click.
 * @author LancersBucket
 * @authorId 355477882082033664
 * @version 1.0.0
 * @source https://github.com/LancersBucket/SingleClickFileSelect
 */
class EventHijacker {
    constructor() {
        this.mutationObserver = null;
        this.event = [null, null];
    }

    startMutationObserver() {
        if (this.mutationObserver) this.mutationObserver.disconnect();

        this.mutationObserver = new MutationObserver((mutationsList) => {
            let buttonAdded = false;
            for (const mutation of mutationsList) {
                for (const node of mutation.addedNodes) {
                    if (node.nodeType === 1) {
                        if (
                            (node.matches && node.matches('[class*="attachButton"][role=button]')) ||
                            (node.querySelector && node.querySelector('[class*="attachButton"][role=button]'))
                        ) {
                            buttonAdded = true;
                            break;
                        }
                    }
                }
                if (buttonAdded) break;
            }
            if (buttonAdded) {
                this.removeEvent();
                this.addEvent();
            }
        });
        this.mutationObserver.observe(document.body, { childList: true, subtree: true });

        this.removeEvent();
        this.addEvent();
    }

    stopMutationObserver() {
        if (this.mutationObserver) this.mutationObserver.disconnect();
        this.mutationObserver = null;
        this.removeEvent();
    }

    async addEvent() {
        const attachButtonElement = document.querySelector('[class*="attachButton"][role=button]');
        const attachButtonHandler = (e) => {
            var target = e.target;
            if (target) {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                
                var handleClick = async () => {
                    var doubleClickEvent = new MouseEvent('dblclick', {
                        bubbles: true,
                        cancelable: false,
                        view: window,
                    });
                    attachButtonElement.dispatchEvent(doubleClickEvent);
                }
                handleClick();
            }
        };
        this.event = [attachButtonElement, attachButtonHandler];
        attachButtonElement.addEventListener('click', attachButtonHandler, { capture: true });
    }

    removeEvent() {
        if (!this.events) return;
        try {
            this.event[0].removeEventListener('click', this.event[1], { capture: true });
        } catch {}
        try {
            this.event[0].removeEventListener('click', this.event[1], { capture: false });
        } catch {}
        this.event = [];
    }
}

const config = {
    info: {
        name: 'SingleClickFileSelect',
        version: '1.0.0',
        github: 'https://github.com/LancersBucket/SingleClickFileSelect',
        github_raw: 'https://raw.githubusercontent.com/LancersBucket/SingleClickFileSelect/refs/heads/master/SingleClickFileSelect.plugin.js',
    },
    defaultConfig: [
        {
            type: 'category',
            name: 'Core Settings',
            id: 'core',
            collapsible: true,
            shown: true,
            settings: [ // Core settings
                {
                    type: 'switch',
                    id: 'checkForUpdates',
                    name: 'Check for Updates',
                    note: 'Check for updates on startup.',
                    value: true,
                },
            ],
        },
    ],
};

module.exports = class ChatButtonsBegone {
    constructor(meta) {
        this.api = new BdApi(meta.name);
        this.eventHijacker = new EventHijacker(meta.name);
        this.settings = this.api.Data.load('settings') || {};

        if (!this.api.Plugins.isEnabled(meta.name)) {
            if (this.settings?.core?.checkForUpdates) {
                this.checkForUpdates();
            }
        }

        this.ensureDefaultSettings();
    }

    compareVersions(a, b) {
        if (a.includes('/')) {
            a = a.split('/')[0];
        }
        if (b.includes('/')) {
            b = b.split('/')[0];
        }
        const aParts = a.split('.').map(Number);
        const bParts = b.split('.').map(Number);
        for (let i = 0; i < Math.min(aParts.length, bParts.length); i++) {
            const aPart = aParts[i] || 0;
            const bPart = bParts[i] || 0;
            if (aPart > bPart) return 1;
            if (aPart < bPart) return -1;
        }
        return 0;
    }

    ensureDefaultSettings() {
        for (const category of config.defaultConfig) {
            if (category.type === 'category') {
                if (!(category.id in this.settings)) {
                    this.settings[category.id] = {};
                }
                for (const setting of category.settings) {
                    if (!(setting.id in this.settings[category.id]) || this.settings[category.id][setting.id] == null) {
                        this.settings[category.id][setting.id] = setting.value;
                    }
                }
            } else {
                if (!(category.id in this.settings)) {
                    this.settings[category.id] = category.value;
                }
            }
        }

        this.api.Data.save('settings', this.settings);
    }

    async checkForUpdates() {
        try {
            // Check the latest version on remote
            const request = new XMLHttpRequest();
            
            request.open('GET', config.info.github_raw);
            request.onload = () => {
                if (request.status === 200) {
                    const remoteVersion = request.responseText.match(/version: ['"]([\d.\/\w]+)['"]/i)?.[1];
                    const localVersion = config.info.version;

                    if (remoteVersion && this.compareVersions(remoteVersion, localVersion) > 0) {
                        BdApi.UI.showConfirmationModal('ChatButtonsBegone Update',
                            `A new version of ChatButtonsBegone (**v${remoteVersion}**) is available!\n\n` +
                            `You are on **v${localVersion}**. Please see the [changelog](${config.info.github}/blob/main/CHANGELOG.md) for a list of changes.\n\n` +
                            `Would you like to update now?`,
                            {
                                confirmText: 'Update',
                                onConfirm: () => {
                                    this.api.Logger.info('Updating plugin...');
                                    require('fs').writeFileSync(
                                        require('path').join(BdApi.Plugins.folder, `${config.info.name}.plugin.js`),
                                        request.responseText
                                    );
                                    this.api.Logger.info('Plugin updated! BetterDiscord will now reload the plugin.');
                                }
                            }
                        );
                    } else {
                        this.api.Logger.info('No updates available.');
                    }
                } else {
                    this.api.Logger.error(`Failed to check for updates. Status: ${request.status}`);
                }
            };
            request.send();
        } catch (error) {
            this.api.Logger.error(`Failed to check for updates: ${error}`);
        }
    }

    async start() {
        this.ensureDefaultSettings();

        if (this.settings.core.checkForUpdates) {
            await this.checkForUpdates();
        }

        try {
            this.eventHijacker.startMutationObserver();
        } catch (error) {
            this.api.Logger.error(`Failed to apply styles. Please report the following error to ${config.info.github}/issues :\n\n${error}`);
            BdApi.UI.showToast('SingleClickFileSelect encountered an error! Check the console for more information.',
                { type: 'error', timeout: '5000' }
            );
        }
    }

    stop() {
        this.eventHijacker.stopMutationObserver();
    }

    getSettingsPanel() {
        const settings = JSON.parse(JSON.stringify(config.defaultConfig));
        settings.forEach(setting => {
            if (setting.type === 'category') {
                setting.settings.forEach(subSetting => {
                    try {
                        subSetting.value = this.settings[setting.id][subSetting.id];    
                    } catch (error) {
                        this.api.Logger.error(error);
                    }
                });
            } else {
                setting.value = this.settings[setting.id];
            }
        });

        return this.api.UI.buildSettingsPanel({
            settings,
            onChange: (category, id, value) => {
                if (category !== null) {
                    try {
                        this.settings[category][id] = value;
                    } catch {
                        this.settings[category] = {};
                        this.settings[category][id] = value;
                    }
                } else {
                    this.settings[id] = value;
                }
                this.api.Data.save('settings', this.settings);
            },
        });
    }
};
/*@end@*/
