'use client'

import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Drawer,
  DrawerOverlay,
  DrawerContent,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  DrawerCloseButton,
  Textarea,
  Button,
  VStack,
  Text,
  HStack,
  Box,
  Heading,
  Skeleton,
  Icon,
  useBreakpointValue,
  IconButton,
  Tooltip,
  Badge,
  Flex,
} from '@chakra-ui/react'
import { useState, useRef, Fragment } from 'react'
import { FiUpload, FiX } from 'react-icons/fi'
import { Check, ArrowsOutSimple, ArrowRight, Sparkle } from '@phosphor-icons/react'
import type { RoleMatchResult, RoleMatchError, FitLevel } from '@/lib/role-match-types'

const CONTACT_EMAIL = 'yosoh.amin@gmail.com'
const MIN_CHARS = 250

const FIT_META: Record<FitLevel, { label: string; color: string; bg: string; steps: number }> = {
  strong: { label: 'Strong match', color: 'green.700', bg: 'green.50', steps: 4 },
  good: { label: 'Good match', color: 'blue.700', bg: 'blue.50', steps: 3 },
  stretch: { label: 'Stretch', color: 'orange.700', bg: 'orange.50', steps: 2 },
  exploratory: { label: 'Exploratory', color: 'gray.700', bg: 'gray.100', steps: 1 },
}

const ERROR_COPY: Record<RoleMatchError, string> = {
  too_short: 'Paste the full job ad, including the requirements or responsibilities. A few keywords are not enough for a fair read.',
  not_a_job_ad: "That doesn't look like a job ad. Paste the role description and I'll take a look.",
  rate_limited: "You've run a few analyses already. Give it a little while, or just email me about the role.",
  quota: 'The AI analysis has hit its limit for today. Email me the role and I’ll reply personally.',
  unavailable: 'The AI analysis is unavailable right now. Email me the role and I’ll reply personally.',
  bad_request: 'Something went wrong with that request. Please try again.',
  network: 'Connection problem. Check your internet and try again.',
}

// Renders **bold** segments from the model output.
function RichText({ children }: { children: string }) {
  const parts = (children || '').split(/(\*\*[^*]+\*\*)/g)
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith('**') && part.endsWith('**') ? (
          <Text as="span" key={i} fontWeight="semibold" color="gray.900">
            {part.slice(2, -2)}
          </Text>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <Text fontSize="xs" fontWeight="semibold" letterSpacing="0.08em" textTransform="uppercase" color="gray.500" mb={3}>
      {children}
    </Text>
  )
}

function FitMeter({ fit }: { fit: FitLevel }) {
  const meta = FIT_META[fit]
  return (
    <HStack spacing={3} bg={meta.bg} color={meta.color} px={3} py={1.5} borderRadius="full" w="fit-content">
      <HStack spacing={1} aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <Box key={i} w="14px" h="6px" borderRadius="full" bg={i <= meta.steps ? 'currentColor' : 'blackAlpha.200'} />
        ))}
      </HStack>
      <Text fontSize="sm" fontWeight="semibold">
        {meta.label}
      </Text>
    </HStack>
  )
}

interface RoleMatcherModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function RoleMatcherModal({ isOpen, onClose }: RoleMatcherModalProps) {
  const [jobAd, setJobAd] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [result, setResult] = useState<RoleMatchResult | null>(null)
  const [error, setError] = useState<RoleMatchError | null>(null)
  const [fileMessage, setFileMessage] = useState('')
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [isProcessingFile, setIsProcessingFile] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const isMobile = useBreakpointValue({ base: true, lg: false })

  const extractText = async (file: File): Promise<string> => {
    if (file.type === 'text/plain') return file.text()

    if (file.type === 'application/pdf') {
      const pdfjsLib = await import('pdfjs-dist')
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
      const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise
      let text = ''
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i)
        const content = await page.getTextContent()
        text += content.items.map((item: any) => item.str ?? '').join(' ') + '\n'
      }
      return text.trim()
    }

    // Images: OCR, loaded only when someone actually uploads a screenshot.
    const { default: Tesseract } = await import('tesseract.js')
    const out = await Tesseract.recognize(file, 'eng')
    return out.data.text.trim()
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const allowed = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf', 'text/plain']
    if (!allowed.includes(file.type)) {
      setFileMessage('Upload a PDF, TXT, JPG or PNG.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setFileMessage('The file must be smaller than 10 MB.')
      return
    }

    setUploadedFile(file)
    setFileMessage('')
    setError(null)
    setIsProcessingFile(true)
    try {
      const text = await extractText(file)
      if (!text) {
        setFileMessage("I couldn't read any text from that file. Paste the job ad instead.")
      } else {
        setJobAd(text)
      }
    } catch (e) {
      console.error('File processing error:', e)
      setFileMessage("I couldn't read that file. Paste the job ad instead.")
      setUploadedFile(null)
    } finally {
      setIsProcessingFile(false)
    }
  }

  const resetFile = () => {
    setUploadedFile(null)
    setFileMessage('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleAnalyze = async () => {
    if (jobAd.trim().length < MIN_CHARS) {
      setError('too_short')
      return
    }
    setError(null)
    setIsAnalyzing(true)
    try {
      const res = await fetch('/api/role-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobAd }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError((data?.error as RoleMatchError) || 'unavailable')
      } else {
        setResult(data as RoleMatchResult)
      }
    } catch {
      setError('network')
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleClose = () => {
    setJobAd('')
    setResult(null)
    setError(null)
    resetFile()
    onClose()
  }

  const mailto = (subject: string, body: string) =>
    window.open(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`)

  const emailAboutRole = () => {
    const role = result?.roleTitle ? ` – ${result.roleTitle}` : ''
    mailto(
      `Role match${role}`,
      `Hi Amin,\n\nI ran a role match on your portfolio${result?.roleTitle ? ` for the ${result.roleTitle} role` : ''} and would like to talk.\n\n`
    )
  }

  const emailManual = () =>
    mailto(
      'Role match request',
      `Hi Amin,\n\nThe role match on your site wasn't available, so here is the role:\n\n${jobAd.slice(0, 1500)}\n`
    )

  const showManualContact = error === 'quota' || error === 'unavailable' || error === 'rate_limited'
  const charCount = jobAd.trim().length

  // ---------- Views ----------
  const loadingView = (
    <VStack spacing={6} align="stretch" py={2} aria-live="polite" aria-busy>
      <Text fontSize="sm" color="gray.500">
        Reading the role and comparing it with my experience…
      </Text>
      <Skeleton h="30px" w="160px" borderRadius="full" />
      <Skeleton h="22px" w="85%" borderRadius="md" />
      {[0, 1].map((i) => (
        <VStack key={i} spacing={2} align="stretch">
          <Skeleton h="12px" w="100px" borderRadius="md" />
          <Skeleton h="16px" w="100%" borderRadius="md" />
          <Skeleton h="16px" w="92%" borderRadius="md" />
          <Skeleton h="16px" w="70%" borderRadius="md" />
        </VStack>
      ))}
    </VStack>
  )

  const inputView = (
    <VStack spacing={4} align="stretch">
      {uploadedFile && (
        <HStack bg="gray.50" border="1px solid" borderColor="gray.200" borderRadius="lg" px={4} py={2} justify="space-between">
          <HStack spacing={2} minW={0}>
            <Icon as={FiUpload} color="gray.500" />
            <Text fontSize="sm" color="gray.700" noOfLines={1}>
              {uploadedFile.name}
              {isProcessingFile && (
                <Text as="span" color="gray.500" ml={2}>
                  {uploadedFile.type.startsWith('image/') ? 'Reading text from image…' : 'Reading…'}
                </Text>
              )}
            </Text>
          </HStack>
          {!isProcessingFile && (
            <Tooltip label="Remove file">
              <IconButton aria-label="Remove file" icon={<FiX />} size="sm" variant="ghost" onClick={resetFile} />
            </Tooltip>
          )}
        </HStack>
      )}

      <Box position="relative">
        <Textarea
          aria-label="Job ad"
          placeholder="Paste the job ad here: about the role, responsibilities and requirements…"
          value={jobAd}
          onChange={(e) => {
            setJobAd(e.target.value)
            if (error === 'too_short') setError(null)
          }}
          rows={isMobile ? 10 : 13}
          fontSize="md"
          resize="vertical"
          borderRadius="xl"
          borderColor="gray.300"
          bg="white"
          _hover={{ borderColor: 'gray.400' }}
          _focusVisible={{ borderColor: 'gray.800', boxShadow: '0 0 0 1px var(--chakra-colors-gray-800)' }}
          isDisabled={isProcessingFile}
          pb={8}
        />
        <Text position="absolute" bottom={2} right={4} fontSize="xs" color={charCount >= MIN_CHARS ? 'gray.400' : 'gray.500'} pointerEvents="none">
          {charCount < MIN_CHARS ? `${charCount} / ${MIN_CHARS} characters` : `${charCount} characters`}
        </Text>
      </Box>

      {(fileMessage || error) && (
        <Box bg={showManualContact ? 'orange.50' : 'gray.50'} borderRadius="lg" p={4} role="status">
          <Text fontSize={{ base: 'sm', lg: 'md' }} color="gray.700" lineHeight="1.6">
            {fileMessage || (error ? ERROR_COPY[error] : '')}
          </Text>
          {showManualContact && (
            <Button mt={3} size="sm" variant="outline" onClick={emailManual}>
              Email me the role
            </Button>
          )}
        </Box>
      )}

      <HStack spacing={2} color="gray.500" fontSize="sm">
        <Icon as={Check} />
        <Text fontSize="sm" color="gray.500">
          Based only on my real experience and projects. Gaps are named, not hidden.
        </Text>
      </HStack>
    </VStack>
  )

  const resultView = result && (
    <VStack spacing={8} align="stretch" py={2}>
      <VStack spacing={4} align="start">
        <FitMeter fit={result.fit} />
        <Heading as="p" fontSize={{ base: 'xl', lg: '2xl' }} fontWeight="normal" lineHeight="1.35" color="gray.900">
          {result.headline}
        </Heading>
        <Text fontSize="md" color="gray.700" lineHeight="1.7">
          <RichText>{result.summary}</RichText>
        </Text>
      </VStack>

      {result.strengths.length > 0 && (
        <Box>
          <SectionLabel>Where I match</SectionLabel>
          <VStack spacing={3} align="stretch">
            {result.strengths.map((s, i) => (
              <HStack key={i} align="start" spacing={3}>
                <Flex mt="3px" flexShrink={0} w="20px" h="20px" borderRadius="full" bg="green.50" color="green.600" align="center" justify="center">
                  <Check size={12} weight="bold" />
                </Flex>
                <Text fontSize="md" color="gray.700" lineHeight="1.6">
                  <RichText>{s}</RichText>
                </Text>
              </HStack>
            ))}
          </VStack>
        </Box>
      )}

      {result.project.title && (
        <Box border="1px solid" borderColor="gray.200" borderRadius="xl" p={5}>
          <SectionLabel>Most relevant case</SectionLabel>
          <Text fontWeight="medium" color="gray.900" fontSize="lg" mb={1}>
            {result.project.title}
          </Text>
          <Text color="gray.600" fontSize="md" lineHeight="1.6">
            <RichText>{result.project.reason}</RichText>
          </Text>
        </Box>
      )}

      {result.gaps.length > 0 && (
        <Box>
          <SectionLabel>Where I'd grow</SectionLabel>
          <VStack spacing={3} align="stretch">
            {result.gaps.map((g, i) => (
              <HStack key={i} align="start" spacing={3}>
                <Flex mt="3px" flexShrink={0} w="20px" h="20px" borderRadius="full" bg="orange.50" color="orange.600" align="center" justify="center">
                  <ArrowsOutSimple size={11} weight="bold" />
                </Flex>
                <Text fontSize="md" color="gray.700" lineHeight="1.6">
                  {g}
                </Text>
              </HStack>
            ))}
          </VStack>
        </Box>
      )}

      {result.nextStep && (
        <Text fontSize="md" color="gray.800" lineHeight="1.6" fontStyle="italic">
          {result.nextStep}
        </Text>
      )}

      <Text fontSize="xs" color="gray.400">
        AI-generated from my CV and case studies. It can be wrong, so treat it as a starting point for a conversation.
      </Text>
    </VStack>
  )

  const body = isAnalyzing ? loadingView : result ? resultView : inputView

  const btnSize = isMobile ? 'md' : 'lg'
  const footer = result ? (
    <HStack spacing={3} w="full">
      <Button
        size={btnSize}
        variant="outline"
        flex={1}
        onClick={() => {
          setResult(null)
          setJobAd('')
          resetFile()
        }}
      >
        Try another role
      </Button>
      <Button size={btnSize} flex={1} bg="gray.900" color="white" _hover={{ bg: 'gray.700' }} rightIcon={<ArrowRight />} onClick={emailAboutRole}>
        Let's talk
      </Button>
    </HStack>
  ) : (
    <HStack spacing={3} w="full">
      <Button
        size={btnSize}
        variant="outline"
        flex={1}
        leftIcon={<FiUpload />}
        onClick={() => fileInputRef.current?.click()}
        isDisabled={isProcessingFile || isAnalyzing}
      >
        {uploadedFile ? 'Change file' : isMobile ? 'Upload' : 'Upload PDF or image'}
      </Button>
      <Button
        size={btnSize}
        flex={1}
        bg="gray.900"
        color="white"
        _hover={{ bg: 'gray.700' }}
        leftIcon={<Sparkle weight="fill" />}
        onClick={handleAnalyze}
        isLoading={isAnalyzing}
        loadingText="Analyzing"
        isDisabled={isProcessingFile}
      >
        Analyze match
      </Button>
    </HStack>
  )

  const header = (
    <>
      <HStack spacing={3} align="center">
        <Heading size={isMobile ? 'md' : 'lg'} color="gray.900" fontWeight="normal">
          {result?.roleTitle ? `Role match: ${result.roleTitle}` : 'Role match'}
        </Heading>
        <Badge fontSize="2xs" px={1.5} borderRadius="full" borderWidth="1.5px" color="blue.600" borderColor="blue.600" bg="transparent">
          Beta
        </Badge>
      </HStack>
      {!result && !isAnalyzing && (
        <Text fontSize={isMobile ? 'sm' : 'md'} color="gray.600" fontWeight="normal" mt={2}>
          Hiring for a design role? Paste the job ad and get an honest read on where I fit, which case to look at, and where I'd need to grow.
        </Text>
      )}
    </>
  )

  return (
    <>
      <input type="file" accept=".jpg,.jpeg,.png,.pdf,.txt" onChange={handleFileUpload} ref={fileInputRef} hidden />

      {isMobile ? (
        <Drawer isOpen={isOpen} onClose={handleClose} placement="bottom" size="full">
          <DrawerOverlay bg="blackAlpha.300" backdropFilter="blur(8px)" />
          <DrawerContent borderTopRadius="2xl" maxH="94dvh" mt="6dvh">
            <DrawerCloseButton size="lg" top={4} />
            <DrawerHeader pt={6} pr={14}>
              {header}
            </DrawerHeader>
            <DrawerBody px={5}>{body}</DrawerBody>
            <DrawerFooter borderTopWidth="1px" borderColor="gray.100" pb="max(16px, env(safe-area-inset-bottom))">
              {footer}
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      ) : (
        <Modal isOpen={isOpen} onClose={handleClose} size="3xl" scrollBehavior="inside" motionPreset="slideInBottom" isCentered>
          <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(10px)" />
          <ModalContent borderRadius="2xl" mx={4} maxH="90vh">
            <ModalHeader pt={7} px={8} pr={16}>
              {header}
            </ModalHeader>
            <ModalCloseButton size="lg" top={5} right={5} />
            <ModalBody px={8}>{body}</ModalBody>
            <ModalFooter px={8} pb={7} borderTopWidth={result ? '1px' : 0} borderColor="gray.100">
              {footer}
            </ModalFooter>
          </ModalContent>
        </Modal>
      )}
    </>
  )
}
