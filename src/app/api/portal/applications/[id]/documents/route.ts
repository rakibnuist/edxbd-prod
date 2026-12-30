import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.doc', '.docx']);
const MAX_BYTES = 10 * 1024 * 1024; // 10MB

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const application = await prisma.application.findUnique({ where: { id } });
  if (!application) return NextResponse.json({ error: 'Application not found' }, { status: 404 });

  const admin = isAdminRole(user.role);
  if (!admin && application.agencyId !== user.agencyId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const docType = String(formData.get('docType') || 'OTHER').toUpperCase();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Please select a file to upload' }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'File must be between 1 byte and 10 MB' }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { error: 'Unsupported file type. Allowed: PDF, JPG, PNG, WEBP, DOC, DOCX.' },
        { status: 400 }
      );
    }

    const safeBase = path
      .basename(file.name, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 48);
    const uniqueName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeBase}${ext}`;
    const relDir = path.join('uploads', 'apps', id);
    const absDir = path.join(process.cwd(), 'public', relDir);
    await fs.mkdir(absDir, { recursive: true });

    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(absDir, uniqueName), buffer);

    const fileUrl = `/${relDir.replace(/\\/g, '/')}/${uniqueName}`;
    const doc = await prisma.applicationDocument.create({
      data: {
        applicationId: id,
        docType,
        fileName: file.name,
        fileUrl,
        fileSize: file.size,
        status: admin ? 'APPROVED' : 'PENDING',
        uploadedByRole: admin ? 'OPS' : 'AGENCY',
      },
    });

    await prisma.applicationEvent.create({
      data: {
        applicationId: id,
        authorId: user.id,
        authorName: user.fullName,
        authorRole: user.role,
        eventType: 'DOCUMENT_UPLOAD',
        message: `Uploaded ${docType.replace(/_/g, ' ')}: ${file.name}`,
      },
    });

    return NextResponse.json({ ok: true, document: doc }, { status: 201 });
  } catch (err) {
    console.error('Document upload failed:', err);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
