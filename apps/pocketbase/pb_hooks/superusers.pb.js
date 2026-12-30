/// <reference path="../pb_data/types.d.ts" />

function isAllowedAdminIP(ip) {
    const { ALLOWED_IPS } = require(`${__hooks}/superusers-allow-list.js`)
    if (ALLOWED_IPS.includes(ip)) {
        return true
    }

    // Opt-in local administration strictly for local development
    if ($os.getenv("PB_ALLOW_LOCAL_ADMIN") === "true") {
        const localIPs = ["127.0.0.1", "::1", "localhost"]
        if (localIPs.includes(ip)) {
            return true
        }
    }

    return false
}

onRecordCreateRequest((e) => {
    if (!isAllowedAdminIP(e.realIP())) {
        throw new BadRequestError(`Not allowed to create superuser`)
    }
    e.next()
}, "_superusers")

onRecordUpdateRequest((e) => {
    if (!isAllowedAdminIP(e.realIP())) {
        throw new BadRequestError(`Not allowed to update superuser`)
    }
    e.next()
}, "_superusers")

onRecordDeleteRequest((e) => {
    if (!isAllowedAdminIP(e.realIP())) {
        throw new BadRequestError(`Not allowed to delete superuser`)
    }
    e.next()
}, "_superusers")

onRecordRequestPasswordResetRequest((e) => {
    if (!isAllowedAdminIP(e.realIP())) {
        throw new BadRequestError(`Not allowed to request password reset for superuser`)
    }
    e.next()
}, "_superusers")

onCollectionViewRequest((e) => {
    if (!isAllowedAdminIP(e.realIP())) {
        throw new BadRequestError(`Not allowed to view collection`)
    }
    e.next()
})

onCollectionCreateRequest((e) => {
    if (!isAllowedAdminIP(e.realIP())) {
        throw new BadRequestError(`Not allowed to create collection`)
    }
    e.next()
})

onCollectionUpdateRequest((e) => {
    if (!isAllowedAdminIP(e.realIP())) {
        throw new BadRequestError(`Not allowed to update collection`)
    }
    e.next()
})

onCollectionDeleteRequest((e) => {
    if (!isAllowedAdminIP(e.realIP())) {
        throw new BadRequestError(`Not allowed to delete collection`)
    }
    e.next()
})

onCollectionsImportRequest((e) => {
    if (!isAllowedAdminIP(e.realIP())) {
        throw new BadRequestError(`Not allowed to import collections`)
    }
    e.next()
})
