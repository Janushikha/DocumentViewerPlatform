import { LocalDocumentsService } from './local-documents.service';

describe('LocalDocumentsService', () => {
  it('returns only public metadata for the controlled fixture catalogue', () => {
    const service = new LocalDocumentsService();
    const response = service.listDocuments();

    expect(response.documents).toHaveLength(11);
    expect(
      response.documents.filter(({ category }) => category !== 'office'),
    ).toHaveLength(8);
    expect(response.documents[0]).toMatchObject({
      id: expect.any(String),
      title: expect.any(String),
      format: expect.any(String),
      mimeType: expect.any(String),
      category: expect.any(String),
    });
    expect(response.documents[0]).not.toHaveProperty('fileName');
  });

  it('includes the supported Office formats in the catalogue', () => {
    const service = new LocalDocumentsService();
    const formats = service
      .listDocuments()
      .documents.map(({ format }) => format);

    expect(formats).toEqual(expect.arrayContaining(['docx', 'xlsx', 'pptx']));
  });
});
