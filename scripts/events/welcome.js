
const { getTime, drive } = global.utils;

if (!global.temp.welcomeEvent)
    global.temp.welcomeEvent = {};

module.exports = {
    config: {
        name: "welcome",
        version: "3.0",
        author: "NAGI SYSTEM",
        category: "events"
    },

    langs: {
        fr: {
            session1: "matin",
            session2: "midi",
            session3: "après-midi",
            session4: "soir",

            welcomeMessage:
                "𖤍 NAGI SYSTEM ⚡\n" +
                "────────────────\n" +
                "│ Connexion établie.\n" +
                "│ Je suis maintenant actif dans ce groupe.\n" +
                "│\n" +
                "│ Préfixe : %1\n" +
                "│ Commandes : %1help\n" +
                "│\n" +
                "│ Initialisation terminée.",

            multiple1: "toi",
            multiple2: "vous",

            defaultWelcomeMessage:
                "𖤍 NAGI SYSTEM ⚡\n" +
                "────────────────\n" +
                "│ 👋 Salut {userName}.\n" +
                "│ Bienvenue dans {boxName}.\n" +
                "│\n" +
                "│ ✦ Membre : {memberNumber}\n" +
                "│ ✦ Effectif : {totalMembers}\n" +
                "│ ✦ Période : {session}\n" +
                "│\n" +
                "│ 🖤 Une nouvelle présence détectée.\n" +
                "│ Installe-toi. Le système continue."
        },

        en: {
            session1: "morning",
            session2: "noon",
            session3: "afternoon",
            session4: "evening",

            welcomeMessage:
                "𖤍 NAGI SYSTEM ⚡\n" +
                "────────────────\n" +
                "│ Connection established.\n" +
                "│ I am now active in this group.\n" +
                "│\n" +
                "│ Prefix: %1\n" +
                "│ Commands: %1help\n" +
                "│\n" +
                "│ Initialization complete.",

            multiple1: "you",
            multiple2: "you all",

            defaultWelcomeMessage:
                "𖤍 NAGI SYSTEM ⚡\n" +
                "────────────────\n" +
                "│ 👋 Hello {userName}.\n" +
                "│ Welcome to {boxName}.\n" +
                "│\n" +
                "│ ✦ Member: {memberNumber}\n" +
                "│ ✦ Total: {totalMembers}\n" +
                "│ ✦ Period: {session}\n" +
                "│\n" +
                "│ 🖤 A new presence detected.\n" +
                "│ Make yourself comfortable."
        }
    },

    onStart: async ({
        threadsData,
        message,
        event,
        api,
        getLang
    }) => {

        if (event.logMessageType !== "log:subscribe")
            return;

        return async function () {

            const { threadID } = event;
            const hours = Number(getTime("HH"));
            const { nickNameBot } = global.GoatBot.config;
            const prefix = global.utils.getPrefix(threadID);

            const participants =
                event.logMessageData.addedParticipants;

            // Détection de l'ajout du bot
            if (
                participants.some(
                    item => item.userFbId == api.getCurrentUserID()
                )
            ) {

                if (nickNameBot)
                    api.changeNickname(
                        nickNameBot,
                        threadID,
                        api.getCurrentUserID()
                    );

                return message.send(
                    getLang("welcomeMessage", prefix)
                );
            }

            // Initialisation des arrivées
            if (!global.temp.welcomeEvent[threadID]) {
                global.temp.welcomeEvent[threadID] = {
                    joinTimeout: null,
                    dataAddedParticipants: []
                };
            }

            const welcomeData =
                global.temp.welcomeEvent[threadID];

            welcomeData.dataAddedParticipants.push(...participants);

            clearTimeout(welcomeData.joinTimeout);

            welcomeData.joinTimeout = setTimeout(async () => {

                try {

                    const threadData =
                        await threadsData.get(threadID);

                    if (
                        threadData.settings &&
                        threadData.settings.sendWelcomeMessage === false
                    )
                        return;

                    const addedParticipants =
                        global.temp.welcomeEvent[threadID]
                            .dataAddedParticipants;

                    const banned =
                        threadData.data.banned_ban || [];

                    const userNames = [];
                    const mentions = [];

                    for (const user of addedParticipants) {

                        if (
                            banned.some(
                                item => item.id == user.userFbId
                            )
                        )
                            continue;

                        userNames.push(user.fullName);

                        mentions.push({
                            tag: user.fullName,
                            id: user.userFbId
                        });
                    }

                    if (userNames.length === 0)
                        return;

                    const session =
                        hours <= 10
                            ? getLang("session1")
                            : hours <= 12
                                ? getLang("session2")
                                : hours <= 18
                                    ? getLang("session3")
                                    : getLang("session4");

                    let welcomeMessage =
                        threadData.data.welcomeMessage ||
                        getLang("defaultWelcomeMessage");

                    const form = {
                        mentions: /\{userNameTag\}/g.test(welcomeMessage)
                            ? mentions
                            : null
                    };

                    welcomeMessage = welcomeMessage

                        .replace(
                            /\{userName\}|\{userNameTag\}/g,
                            userNames.join(", ")
                        )

                        .replace(
                            /\{boxName\}|\{threadName\}/g,
                            threadData.threadName || "Groupe inconnu"
                        )

                        .replace(
                            /\{multiple\}/g,
                            userNames.length > 1
                                ? getLang("multiple2")
                                : getLang("multiple1")
                        )

                        .replace(/\{session\}/g, session);

                    form.body = welcomeMessage;

                    // Gestion des pièces jointes
                    if (threadData.data.welcomeAttachment) {

                        const files =
                            threadData.data.welcomeAttachment;

                        const attachments = files.map(
                            file => drive.getFile(file, "stream")
                        );

                        form.attachment = (
                            await Promise.allSettled(attachments)
                        )
                            .filter(
                                result => result.status === "fulfilled"
                            )
                            .map(result => result.value);
                    }

                    await message.send(form);

                } catch (error) {

                    console.error(
                        "[NAGI SYSTEM] Welcome Error:",
                        error
                    );

                } finally {

                    delete global.temp.welcomeEvent[threadID];

                }

            }, 1500);
        };
    }
};
