/**
 * MCP Tools & Resources registry for EduExpress International
 * Connects Gemini Agent to eduexpressint.com CRM/Tracker + info@eduexpressint.com official email.
 */

export function buildToolRegistry({ websiteDb, mailClient }) {
  const tools = [
    // ── WEBSITE & CRM TOOLS (eduexpressint.com) ────────────────────────────
    {
      name: 'website_overview',
      title: 'EduExpress Website & CRM Overview',
      description:
        'Get a live operational summary of eduexpressint.com: total leads, new uncontacted inquiries, Application Tracker counts by cohort (2027/2026), stage breakdown, destination breakdown, university catalog size, and open staff tasks.',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      handler: async () => websiteDb.getWebsiteOverview(),
    },
    {
      name: 'search_applications',
      title: 'Search Application Tracker',
      description:
        'Search student files in the eduexpressint.com Application Tracker by student name, permanent SL / File Ref No. (e.g. LEAD-0446, APP-0483), passport, phone, university, program, country, intake, year, or stage.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Free-text search (name, SL/Ref No., passport, phone, university, program, counselor)' },
          country: { type: 'string', description: 'Exact destination country, e.g. China, Malaysia, Hungary, Finland' },
          intake: { type: 'string', description: 'Intake filter, e.g. March 2027, September 2027, January 2027' },
          year: { type: 'string', description: 'Cohort year filter, e.g. 2027 or 2026' },
          stage: {
            type: 'string',
            description:
              'Application stage key: documents, ready, submitted, interview, pre_admission, deposit, admitted, jw202, visa_applied, visa_approved, partial_payment, air_ticket, complete_payment, pre_departure, fly, documents_withdraw, application_withdraw',
          },
          limit: { type: 'integer', minimum: 1, maximum: 100, default: 25 },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      handler: async (args) => websiteDb.searchApplications(args),
    },
    {
      name: 'get_application_dossier',
      title: 'Get Student Application Dossier',
      description:
        'Load the full student application dossier from eduexpressint.com by permanent SL / Ref No. (e.g. LEAD-0446, APP-0483) or internal ID, including document checklist (received & missing docs), university submissions, tracking portal URL, and recent activity timeline.',
      inputSchema: {
        type: 'object',
        properties: {
          refOrId: { type: 'string', description: 'Student permanent SL / Ref No. (e.g. LEAD-0446) or application ID' },
        },
        required: ['refOrId'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      handler: async (args) => websiteDb.getApplicationDossier(args),
    },
    {
      name: 'add_application_note',
      title: 'Add Note to Student Application File',
      description:
        'Log an internal team note (or optional student-visible /track portal update) onto a student file in the eduexpressint.com Application Tracker by SL / Ref No.',
      inputSchema: {
        type: 'object',
        properties: {
          refOrId: { type: 'string', description: 'Student permanent SL / Ref No. (e.g. LEAD-0446) or application ID' },
          note: { type: 'string', description: 'Note text to append to the timeline' },
          visibleToStudent: {
            type: 'boolean',
            default: false,
            description: 'False (default) for internal staff note; true to post visible update to student /track portal',
          },
        },
        required: ['refOrId', 'note'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      handler: async (args, auth) =>
        websiteDb.addApplicationNote({
          ...args,
          actorEmail: auth?.email || 'gemini-agent@eduexpressint.com',
        }),
    },
    {
      name: 'update_application_stage',
      title: 'Update Student Application Stage',
      description:
        'Move a student file to a new milestone stage in the eduexpressint.com Application Tracker by SL / Ref No. Keeps the file SL / Ref No. permanently locked and logs an audit event.',
      inputSchema: {
        type: 'object',
        properties: {
          refOrId: { type: 'string', description: 'Student permanent SL / Ref No. (e.g. LEAD-0446) or application ID' },
          stage: {
            type: 'string',
            enum: [
              'documents',
              'ready',
              'submitted',
              'interview',
              'pre_admission',
              'deposit',
              'admitted',
              'jw202',
              'visa_applied',
              'visa_approved',
              'partial_payment',
              'air_ticket',
              'complete_payment',
              'pre_departure',
              'fly',
              'documents_withdraw',
              'application_withdraw',
            ],
            description: 'Target application stage key',
          },
        },
        required: ['refOrId', 'stage'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      handler: async (args, auth) =>
        websiteDb.updateApplicationStage({
          ...args,
          actorEmail: auth?.email || 'gemini-agent@eduexpressint.com',
        }),
    },
    {
      name: 'search_leads',
      title: 'Search CRM Student Leads',
      description:
        'Search pre-application student inquiries and leads in eduexpressint.com CRM by name, phone, email, country, or status.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search name, phone, email, program, or notes' },
          status: { type: 'string', description: 'Lead status filter (e.g. new, contacted, follow_up, qualified, closed)' },
          country: { type: 'string', description: 'Preferred destination country' },
          onlyPreApplication: { type: 'boolean', default: true, description: 'If true (default), exclude files already in Application Tracker' },
          limit: { type: 'integer', minimum: 1, maximum: 100, default: 25 },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      handler: async (args) => websiteDb.searchLeads(args),
    },
    {
      name: 'create_crm_lead',
      title: 'Create Student Lead in Website CRM',
      description:
        'Create a new student inquiry lead directly inside eduexpressint.com CRM (for example, turning an inquiry email from info@eduexpressint.com into a tracked CRM lead).',
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Student full name' },
          phone: { type: 'string', description: 'Phone or WhatsApp number' },
          email: { type: 'string', description: 'Student email address' },
          country: { type: 'string', default: 'China', description: 'Preferred study destination' },
          program: { type: 'string', description: 'Intended major or degree program' },
          intake: { type: 'string', description: 'Target intake (e.g. September 2027, March 2027)' },
          academicResults: { type: 'string', description: 'Latest academic results (e.g. HSC 4.80, IELTS 6.0)' },
          notes: { type: 'string', description: 'Summary of student inquiry' },
          source: { type: 'string', default: 'email_inquiry', description: 'Lead acquisition source' },
        },
        required: ['name'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      handler: async (args, auth) =>
        websiteDb.createCrmLead({
          ...args,
          actorEmail: auth?.email || 'gemini-agent@eduexpressint.com',
        }),
    },
    {
      name: 'search_universities',
      title: 'Search EduExpress Verified University Catalog',
      description:
        'Search verified universities listed on eduexpressint.com by name, city, province, major, destination country, CSC scholarship eligibility, or MOE MBBS listing.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'University name, city, province, or major keyword' },
          country: { type: 'string', description: 'Country filter (e.g. China, Malaysia, Hungary, UK)' },
          cscOnly: { type: 'boolean', default: false, description: 'Only return CSC-designated Chinese universities' },
          mbbsOnly: { type: 'boolean', default: false, description: 'Only return MOE-listed English MBBS universities' },
          limit: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      handler: async (args) => websiteDb.searchUniversities(args),
    },
    {
      name: 'list_updates',
      title: 'List Website Updates & Guides',
      description:
        'List or search existing posts on eduexpressint.com/updates (admissions alerts, scholarship notices, university guides, visa updates) by keyword, category, or status (published/draft/archived).',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search by title, slug, excerpt, or tags' },
          category: { type: 'string', description: 'Category filter (e.g. admissions, scholarships, China, Malaysia, Europe, guides)' },
          status: { type: 'string', enum: ['all', 'published', 'draft', 'archived'], default: 'all' },
          limit: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      handler: async (args) => websiteDb.listUpdates(args),
    },
    {
      name: 'create_update',
      title: 'Publish New Website Update',
      description:
        'Create and publish (or save as draft) a new Update article on eduexpressint.com/updates. Accepts clean Markdown or HTML body, auto-sanitizes HTML, fills EduExpress editorial defaults, and immediately refreshes the live website cache.',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Headline of the update (e.g. "Zhejiang University 2027 CSC Scholarship Deadline & Guide")' },
          slug: { type: 'string', description: 'Optional lowercase hyphenated URL slug (auto-generated from title if omitted)' },
          content: { type: 'string', description: 'Article body in Markdown (## headings, bullets, **bold**, links) or clean HTML (h2/h3, p, ul, table)' },
          excerpt: { type: 'string', description: 'Short 1-2 sentence summary shown on /updates cards (auto-generated if omitted)' },
          category: {
            type: 'string',
            default: 'admissions',
            description: 'Primary category: admissions, scholarships, guides, announcements, China, Malaysia, Europe, Visa & Policy, Exam Guide',
          },
          categories: { type: 'array', items: { type: 'string' }, description: 'Category tags, e.g. ["Admissions", "China", "Scholarships"]' },
          tags: { type: 'array', items: { type: 'string' }, description: 'SEO keyword tags' },
          sourceUrls: { type: 'array', items: { type: 'string' }, description: 'Official university/embassy https:// verification URLs' },
          deadlineAt: { type: 'string', description: 'Optional application deadline date (YYYY-MM-DD)' },
          featuredImage: { type: 'string', description: 'Optional site path (/updates/covers/...) or https:// image URL' },
          metaTitle: { type: 'string', description: 'Optional SEO title override' },
          metaDescription: { type: 'string', description: 'Optional SEO description override' },
          author: { type: 'string', default: 'EduExpress International Admissions Desk' },
          isPublished: { type: 'boolean', default: true, description: 'true = publish live immediately; false = save as draft' },
          isFeatured: { type: 'boolean', default: false, description: 'Pin as featured update' },
        },
        required: ['title', 'content'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      handler: async (args) => websiteDb.createUpdate(args),
    },
    {
      name: 'edit_update',
      title: 'Edit or Publish Existing Website Update',
      description:
        'Update an existing article on eduexpressint.com/updates by slug or ID (edit title/body/deadline, publish a draft, unpublish, or archive) and refresh the live website cache.',
      inputSchema: {
        type: 'object',
        properties: {
          slugOrId: { type: 'string', description: 'Existing update slug or ID' },
          title: { type: 'string' },
          content: { type: 'string', description: 'Updated body in Markdown or clean HTML' },
          excerpt: { type: 'string' },
          category: { type: 'string' },
          categories: { type: 'array', items: { type: 'string' } },
          tags: { type: 'array', items: { type: 'string' } },
          sourceUrls: { type: 'array', items: { type: 'string' } },
          deadlineAt: { type: 'string', description: 'YYYY-MM-DD or empty string to clear' },
          featuredImage: { type: 'string' },
          metaTitle: { type: 'string' },
          metaDescription: { type: 'string' },
          isPublished: { type: 'boolean' },
          isFeatured: { type: 'boolean' },
          archive: { type: 'boolean', description: 'true to archive closed intake update; false to unarchive' },
        },
        required: ['slugOrId'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      handler: async (args) => websiteDb.editUpdate(args),
    },

    // ── OFFICIAL EMAIL TOOLS (info@eduexpressint.com via Hostinger Mail API) ──
    {
      name: 'email_list_folders',
      title: 'List Official Email Folders',
      description: 'List mailbox folders (INBOX, Sent, Drafts, Junk, Trash, custom folders) in info@eduexpressint.com.',
      inputSchema: {
        type: 'object',
        properties: {
          page: { type: 'integer', minimum: 1, default: 1 },
          perPage: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
      handler: async (args) => mailClient.listFolders(args),
    },
    {
      name: 'email_list_messages',
      title: 'List Official Emails (info@eduexpressint.com)',
      description:
        'List recent email messages in info@eduexpressint.com (defaults to INBOX, newest first). Returns UID, subject, sender, date, and flags.',
      inputSchema: {
        type: 'object',
        properties: {
          folder: { type: 'string', default: 'INBOX', description: 'Mailbox folder path (e.g. INBOX, Sent, Drafts)' },
          page: { type: 'integer', minimum: 1, default: 1 },
          perPage: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
          sort: { type: 'string', enum: ['-uid', 'uid', '-date', 'date'], default: '-uid' },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
      handler: async (args) => mailClient.listMessages(args),
    },
    {
      name: 'email_search',
      title: 'Search Official Emails (info@eduexpressint.com)',
      description:
        'Search messages in info@eduexpressint.com by keyword, sender, recipient, subject, body text, IMAP flags (e.g. \\Seen, \\Flagged), or date range (YYYY-MM-DD).',
      inputSchema: {
        type: 'object',
        properties: {
          folder: { type: 'string', default: 'INBOX' },
          text: { type: 'string', description: 'Substring match across headers and body' },
          from: { type: 'string', description: 'Filter by sender address or name' },
          to: { type: 'string', description: 'Filter by recipient' },
          subject: { type: 'string', description: 'Filter by subject keyword' },
          body: { type: 'string', description: 'Filter by message body text' },
          since: { type: 'string', description: 'Only messages on/after YYYY-MM-DD' },
          before: { type: 'string', description: 'Only messages before YYYY-MM-DD' },
          flags: { type: 'array', items: { type: 'string' }, description: 'IMAP flags e.g. ["\\\\Flagged"]' },
          page: { type: 'integer', minimum: 1, default: 1 },
          perPage: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
      handler: async (args) => mailClient.searchMessages(args),
    },
    {
      name: 'email_read_message',
      title: 'Read Official Email Message',
      description:
        'Read the full headers, metadata, attachments list, and text content of a specific email in info@eduexpressint.com by folder and UID.',
      inputSchema: {
        type: 'object',
        properties: {
          folder: { type: 'string', default: 'INBOX' },
          uid: { type: 'integer', minimum: 1, description: 'Numeric message UID from email_list_messages or email_search' },
        },
        required: ['uid'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
      handler: async (args) => mailClient.readMessage(args),
    },
    {
      name: 'email_create_draft',
      title: 'Create Draft in info@eduexpressint.com',
      description:
        'Save a draft email inside the Drafts folder of info@eduexpressint.com for human review before sending. Preferred safe option when preparing student or partner replies.',
      inputSchema: {
        type: 'object',
        properties: {
          to: { type: 'array', items: { type: 'string' }, description: 'Recipient email address(es)' },
          cc: { type: 'array', items: { type: 'string' } },
          bcc: { type: 'array', items: { type: 'string' } },
          subject: { type: 'string' },
          text: { type: 'string', description: 'Plain-text message body' },
          html: { type: 'string', description: 'Optional HTML message body' },
        },
        required: ['subject', 'text'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
      handler: async (args) => mailClient.createDraft(args),
    },
    {
      name: 'email_send',
      title: 'Send Official Email from info@eduexpressint.com',
      description:
        'Send an outgoing email (or threaded reply via replyToUid) directly from info@eduexpressint.com as EduExpress International. Only use when the user explicitly asks to send.',
      inputSchema: {
        type: 'object',
        properties: {
          to: { type: 'array', items: { type: 'string' }, description: 'Primary recipient email address(es)' },
          cc: { type: 'array', items: { type: 'string' } },
          bcc: { type: 'array', items: { type: 'string' } },
          subject: { type: 'string' },
          text: { type: 'string', description: 'Plain-text message body' },
          html: { type: 'string', description: 'Optional HTML message body' },
          replyToUid: { type: 'integer', minimum: 1, description: 'Optional UID of original message to thread reply' },
          replyToFolder: { type: 'string', default: 'INBOX', description: 'Folder of original message when replying' },
        },
        required: ['to', 'subject', 'text'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
      handler: async (args) => mailClient.sendEmail(args),
    },
    {
      name: 'email_update_flags',
      title: 'Mark Email Read / Unread / Flagged',
      description: 'Add or remove IMAP flags (e.g. \\Seen, \\Flagged) on a message in info@eduexpressint.com.',
      inputSchema: {
        type: 'object',
        properties: {
          folder: { type: 'string', default: 'INBOX' },
          uid: { type: 'integer', minimum: 1 },
          addFlags: { type: 'array', items: { type: 'string' }, description: 'Flags to add, e.g. ["\\\\Seen", "\\\\Flagged"]' },
          removeFlags: { type: 'array', items: { type: 'string' }, description: 'Flags to remove, e.g. ["\\\\Seen"]' },
        },
        required: ['uid'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      handler: async (args) => mailClient.updateFlags(args),
    },
  ];

  const toolMap = new Map(tools.map((t) => [t.name, t]));

  const resources = [
    {
      uri: 'eduexpress://company-profile',
      name: 'EduExpress Official Company Profile & Fee Policy',
      mimeType: 'application/json',
      description: 'Authoritative office hours, address, phone/WhatsApp, transparent fee rules, and service exclusions for EduExpress International.',
      read: async () => ({
        company: 'EduExpress International',
        tagline: 'Study Abroad, With the Costs in Writing',
        website: 'https://eduexpressint.com',
        officialEmail: 'info@eduexpressint.com',
        phones: ['+880 1983-333566', '+880 1329-663505'],
        officeAddress: 'Evergreen Latif, House 12/1, Road 4/A (Ground Floor), Dhanmondi, Dhaka 1209, Bangladesh',
        hours: 'Saturday–Thursday, 11:00 AM–6:00 PM (Friday strictly closed)',
        feePolicy: {
          china: 'BDT 0 before visa approval; BDT 200,000 full service package payable 100% after China visa approval (university/embassy/medical/notarization/deposit paid separately as itemized on ClearCost Sheet).',
          malaysia: 'BDT 0 consultancy fee (student self-pays direct university, EMGS, medical, SEV, and ticket).',
          europeAndUk: 'BDT 0 before visa; BDT 100,000 payable 100% after visa approval.',
        },
        exclusions: ['NO job visas or work permits', 'NO tourist or business visas', 'Strictly higher-education academic consultancy'],
        standardDisclaimer:
          'EduExpress International provides admission and visa-application guidance under written service terms. Final admission, scholarship award, and visa issuance decisions rest solely with the respective universities and official embassy authorities.',
      }),
    },
    {
      uri: 'eduexpress://overview',
      name: 'Live Website & Application Tracker Overview',
      mimeType: 'application/json',
      description: 'Live snapshot of EduExpress leads, applications by stage/cohort, and verified university catalog counts.',
      read: async () => websiteDb.getWebsiteOverview(),
    },
  ];

  const resourceMap = new Map(resources.map((r) => [r.uri, r]));

  return {
    listTools() {
      return tools.map(({ name, title, description, inputSchema, annotations }) => ({
        name,
        title,
        description,
        inputSchema,
        annotations,
      }));
    },
    async callTool(name, args, auth) {
      const tool = toolMap.get(name);
      if (!tool) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Unknown tool: ${name}` }],
        };
      }
      try {
        const result = await tool.handler(args || {}, auth);
        return {
          isError: false,
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: err instanceof Error ? err.message : String(err) }],
        };
      }
    },
    listResources() {
      return resources.map(({ uri, name, mimeType, description }) => ({
        uri,
        name,
        mimeType,
        description,
      }));
    },
    async readResource(uri) {
      const res = resourceMap.get(uri);
      if (!res) throw new Error(`Resource not found: ${uri}`);
      const data = await res.read();
      return {
        contents: [
          {
            uri: res.uri,
            mimeType: res.mimeType,
            text: JSON.stringify(data, null, 2),
          },
        ],
      };
    },
  };
}
